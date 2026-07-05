import { getClient } from '../config/redis.js';
import config from '../config/env.js';

const ttl = config.redis.ttl;

export async function get(key) {
  try {
    const raw = await getClient().get(key);
    if (raw === null) return null;
    return JSON.parse(raw);
  } catch (err) {
    console.error(`[redisService] get error for key "${key}":`, err.message);
    return null;
  }
}

export async function set(key, value) {
  try {
    const serialized = JSON.stringify(value);
    await getClient().set(key, serialized, { EX: ttl });
  } catch (err) {
    console.error(`[redisService] set error for key "${key}":`, err.message);
  }
}

export async function del(key) {
  try {
    await getClient().del(key);
  } catch (err) {
    console.error(`[redisService] del error for key "${key}":`, err.message);
  }
}
