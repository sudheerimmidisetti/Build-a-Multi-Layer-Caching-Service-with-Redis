import LRUCache from '../cache/LRUCache.js';
import config from '../config/env.js';
import * as redis from './redisService.js';
import { hitL1, hitL2, miss } from '../cache/metrics.js';

const l1 = new LRUCache(config.lru.capacity);

export function getFromL1(key) {
  const data = l1.get(key);
  if (data !== null) {
    hitL1();
    return data;
  }
  return null;
}

export async function getFromL2(key) {
  const data = await redis.get(key);
  if (data !== null) {
    hitL2();
    // Promote to L1
    l1.put(key, data);
    return data;
  }
  return null;
}

export async function saveToAllLayers(key, data) {
  await redis.set(key, data);
  l1.put(key, data);
}

export function recordMiss() {
  miss();
}
