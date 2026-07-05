import * as cache from './cacheService.js';
import * as lock from './lockService.js';
import * as oracle from './oracleService.js';

export async function getData(key, bypassCache = false) {
  if (bypassCache) {
    cache.recordMiss();
    const data = await oracle.fetchFromOracle(key);
    await cache.saveToAllLayers(key, data);
    return { source: 'oracle', data };
  }

  // L1 lookup
  const l1Result = cache.getFromL1(key);
  if (l1Result !== null) {
    return { source: 'l1', data: l1Result };
  }

  // L2 lookup
  const l2Result = await cache.getFromL2(key);
  if (l2Result !== null) {
    return { source: 'l2', data: l2Result };
  }

  // Cache miss — acquire lock before hitting Oracle.
  // Pass a recheck function so the lock retry loop can bail out
  // early if another process populates the cache while we wait.
  const recheckCache = async () => {
    const l1 = cache.getFromL1(key);
    if (l1 !== null) return { source: 'l1', data: l1 };

    const l2 = await cache.getFromL2(key);
    if (l2 !== null) return { source: 'l2', data: l2 };

    return null;
  };

  const { acquired, cacheHit } = await lock.acquire(key, recheckCache);

  // Another process populated cache while we were waiting for the lock
  if (cacheHit) return cacheHit;

  if (!acquired) {
    // Lock exhausted retries and cache is still empty
    throw new Error(`Failed to acquire lock for key "${key}" and data not found in cache`);
  }

  try {
    // Recheck cache after acquiring lock — another request may have populated it
    const postLockResult = await recheckCache();
    if (postLockResult) return postLockResult;

    // Actually fetch from Oracle
    cache.recordMiss();
    const data = await oracle.fetchFromOracle(key);

    await cache.saveToAllLayers(key, data);
    return { source: 'oracle', data };
  } finally {
    await lock.release(key);
  }
}

