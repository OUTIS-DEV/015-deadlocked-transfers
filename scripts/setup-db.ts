import { createPool } from '../server/db.js';
import { setupDatabase } from '../server/database/setup.js';

const pool = createPool();
try {
  await setupDatabase(pool);
  const summary = await pool.query<{ wallets: number; total: string }>(
    'SELECT COUNT(*)::int AS wallets, SUM(balance_pence) AS total FROM challenge_015.wallets',
  );
  const { wallets, total } = summary.rows[0];
  console.log(`Wallets ready in challenge_015: ${wallets} wallets holding ${(Number(total) / 100).toFixed(2)} GBP in total.`);
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
