import { createApp } from './app.js';
import { config } from './config.js';
import { createPool } from './db.js';

const pool = createPool();

createApp({ pool }).listen(config.port, '127.0.0.1', () => {
  console.log(`Potluck wallets on http://127.0.0.1:${config.port} (API at /api/wallets and /api/transfers)`);
});
