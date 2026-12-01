import type { Pool } from '../server/db.js';

/** Total money across every wallet, straight from the database. */
export async function totalBalance(pool: Pool): Promise<number> {
  const result = await pool.query<{ total: string }>('SELECT SUM(balance_pence) AS total FROM challenge_015.wallets');
  return Number(result.rows[0].total);
}

/**
 * PostgreSQL's own count of deadlocks detected in this database since its
 * statistics were last reset (pg_stat_database.deadlocks). Each server process
 * reports its numbers when it goes idle, so a new deadlock can take a second
 * or so to show up here.
 */
export async function deadlocksSoFar(pool: Pool): Promise<number> {
  const client = await pool.connect();
  try {
    await client.query('SELECT pg_stat_clear_snapshot()');
    const result = await client.query<{ deadlocks: string }>(
      'SELECT deadlocks FROM pg_stat_database WHERE datname = current_database()',
    );
    return Number(result.rows[0].deadlocks);
  } finally {
    client.release();
  }
}
