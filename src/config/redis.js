import { createClient } from 'redis';
import config from '../config/env.js';

let client = null;

export async function connect() {
  client = createClient({
    socket: {
      host: config.redis.host,
      port: config.redis.port,
      reconnectStrategy(retries) {
        if (retries > 10) {
          console.error('[redis] max reconnect attempts reached');
          return new Error('max reconnect attempts');
        }
        return Math.min(retries * 200, 3000);
      },
    },
  });

  client.on('error', (err) => {
    console.error('[redis] connection error:', err.message);
  });

  client.on('ready', () => {
    console.log('[redis] ready');
  });

  await client.connect();
  return client;
}

export function getClient() {
  if (!client) {
    throw new Error('Redis client not initialized. Call connect() first.');
  }
  return client;
}

