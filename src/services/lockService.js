import { getClient } from '../config/redis.js';
import config from '../config/env.js';
import { preventStampede } from '../cache/metrics.js';

const { timeout, retryDelay, maxRetries } = config.lock;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Tries to acquire a Redis-based distributed lock.
 * @param {string} key - the resource key to lock
 * @param {Function} [recheckFn] - optional async fn called between retries;
 *   if it returns truthy, lock acquisition is abandoned (data is already available)
 * @returns {{ acquired: boolean, cacheHit: * }}
 */
export async function acquire(key, recheckFn) {
  const lockKey = `lock:${key}`;
  const redis = getClient();

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const result = await redis.set(lockKey, 'true', { NX: true, PX: timeout });
    if (result) return { acquired: true, cacheHit: null };

    preventStampede();
    await sleep(retryDelay);

    // Between retries, let the caller recheck cache
    if (recheckFn) {
      const cached = await recheckFn();
      if (cached !== null && cached !== undefined) {
        return { acquired: false, cacheHit: cached };
      }
    }
  }

  return { acquired: false, cacheHit: null };
}

export async function release(key) {
  const lockKey = `lock:${key}`;
  try {
    await getClient().del(lockKey);
  } catch (err) {
    console.error(`[lockService] release error for "${lockKey}":`, err.message);
  }
}

