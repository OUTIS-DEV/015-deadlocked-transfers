// Prints every wallet's balance and the total, straight from the database.
import { createPool } from '../server/db.js';
import { walletsRepository } from '../server/transfers/wallets.repository.js';

const pool = createPool();
try {
  const { wallets, totalPence } = await walletsRepository(pool).list();
  for (const wallet of wallets) {
    console.log(`#${String(wallet.id).padStart(2)} ${wallet.handle.padEnd(8)} ${(wallet.balancePence / 100).toFixed(2).padStart(10)} GBP`);
  }
  console.log(`total        ${(totalPence / 100).toFixed(2).padStart(10)} GBP`);
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
