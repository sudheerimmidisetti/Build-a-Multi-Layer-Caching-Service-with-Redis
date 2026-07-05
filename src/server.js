import app from './app.js';
import config from './config/env.js';
import { connect } from './config/redis.js';

async function start() {
  try {
    await connect();
    console.log('[server] redis connected');

    app.listen(config.port, () => {
      console.log(`[server] listening on port ${config.port}`);
    });
  } catch (err) {
    console.error('[server] failed to start:', err.message);
    process.exit(1);
  }
}

start();
