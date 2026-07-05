const config = {
  port: parseInt(process.env.PORT, 10) || 3000,
  redis: {
    host: process.env.REDIS_HOST || '127.0.0.1',
    port: parseInt(process.env.REDIS_PORT, 10) || 6379,
    ttl: parseInt(process.env.REDIS_TTL, 10) || 30,
  },
  lru: {
    capacity: parseInt(process.env.LRU_CAPACITY, 10) || 100,
  },
  lock: {
    timeout: parseInt(process.env.LOCK_TIMEOUT, 10) || 5000,
    retryDelay: parseInt(process.env.LOCK_RETRY_DELAY, 10) || 100,
    maxRetries: parseInt(process.env.LOCK_MAX_RETRIES, 10) || 50,
  },
  oracle: {
    delay: parseInt(process.env.ORACLE_DELAY, 10) || 2000,
  },
};

export default config;
