// Puts the running API under load the way a busy Friday night does: friends
// settling up with each other at the same time, often in both directions.
// Usage (with the API running): npm run load [-- <concurrency> ...]
import { setTimeout as sleep } from 'node:timers/promises';
import { config } from '../server/config.js';
import { createPool } from '../server/db.js';
import { deadlocksSoFar, totalBalance } from './stats.js';

const levels = process.argv.slice(2).map(Number);
const concurrencyLevels = levels.length > 0 ? levels : [1, 2, 4, 8, 16];
if (concurrencyLevels.some((level) => !Number.isInteger(level) || level < 1 || level > 64)) {
  console.error('Usage: npm run load -- [concurrency 1-64] ...');
  process.exit(2);
}

const TRANSFERS_PER_LEVEL = 48;
const base = `http://127.0.0.1:${config.port}/api/transfers`;
const pounds = (pence: number) => `£${(pence / 100).toFixed(2)}`;

/** The same pseudo-random sequence on every run, so runs can be compared. */
function* friendsSettlingUp(seed: number) {
  let state = seed;
  const next = () => {
    state = (Math.imul(state, 1103515245) + 12345) >>> 0;
    return state >>> 8;
  };
  for (let i = 0; ; i += 1) {
    // Eight friends (wallets 1–8) paying each other small amounts.
    const fromWalletId = 1 + (next() % 8);
    const toWalletId = 1 + ((fromWalletId - 1 + 1 + (next() % 7)) % 8);
    yield { fromWalletId, toWalletId, amountPence: 100 + (next() % 400), note: `load test ${i}` };
  }
}

async function runLevel(concurrency: number) {
  const transfers = friendsSettlingUp(2025);
  let sent = 0;
  const outcomes: Record<string, number> = {};
  const started = Date.now();
  async function worker() {
    while (sent < TRANSFERS_PER_LEVEL) {
      sent += 1;
      const body = transfers.next().value!;
      const response = await fetch(base, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      const key = response.status === 201 ? 'ok' : `${response.status} ${((await response.json()) as { error: string }).error}`;
      outcomes[key] = (outcomes[key] ?? 0) + 1;
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));
  return { outcomes, seconds: (Date.now() - started) / 1000 };
}

const pool = createPool();
try {
  const totalBefore = await totalBalance(pool);
  const deadlocksBefore = await deadlocksSoFar(pool);
  console.log(`${TRANSFERS_PER_LEVEL} transfers at each concurrency level · money in all wallets: ${pounds(totalBefore)}`);

  for (const concurrency of concurrencyLevels) {
    const { outcomes, seconds } = await runLevel(concurrency);
    const failed = TRANSFERS_PER_LEVEL - (outcomes.ok ?? 0);
    const detail = Object.entries(outcomes).filter(([key]) => key !== 'ok').map(([key, count]) => `${count}× ${key}`).join(', ');
    console.log(
      `concurrency ${String(concurrency).padStart(2)} · ${String(outcomes.ok ?? 0).padStart(2)} ok · `
      + `${String(failed).padStart(2)} failed (${((failed / TRANSFERS_PER_LEVEL) * 100).toFixed(1).padStart(4)}%) · `
      + `${seconds.toFixed(1)} s${detail ? ` · ${detail}` : ''}`,
    );
  }

  await sleep(1500); // give PostgreSQL a moment to publish its statistics
  console.log('');
  console.log(`money in all wallets afterwards: ${pounds(await totalBalance(pool))}`);
  console.log(`deadlocks detected by PostgreSQL during the run: ${(await deadlocksSoFar(pool)) - deadlocksBefore}`);
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
