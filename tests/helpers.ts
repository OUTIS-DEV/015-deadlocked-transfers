import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { setTimeout as sleep } from 'node:timers/promises';
import { createApp } from '../server/app.js';
import { createPool, type Pool } from '../server/db.js';
import { setupDatabase } from '../server/database/setup.js';
import { deadlocksSoFar, totalBalance } from '../scripts/stats.js';

export { deadlocksSoFar, totalBalance };

/** Money in the seeded wallets: £6,400.00. */
export const SEEDED_TOTAL_PENCE = 640_000;

export type RunningApi = {
  baseUrl: string;
  pool: Pool;
  logs: string[];
  close: () => Promise<void>;
};

export type TransferBody = { fromWalletId: number; toWalletId: number; amountPence: number; note?: string };

/** Starts the real API on a random local port against DATABASE_URL. */
export async function startApi(): Promise<RunningApi> {
  const pool = createPool();
  const logs: string[] = [];
  const server: Server = await new Promise((resolve) => {
    const listening = createApp({ pool, log: (line) => logs.push(line) }).listen(0, '127.0.0.1', () => resolve(listening));
  });
  const { port } = server.address() as AddressInfo;
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    pool,
    logs,
    close: async () => {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await pool.end();
    },
  };
}

/** Restores the seeded wallets so every test starts from the same data. */
export async function resetWallets(pool: Pool): Promise<void> {
  await setupDatabase(pool);
}

export async function getJson(api: RunningApi, path: string): Promise<{ status: number; body: any }> {
  const response = await fetch(`${api.baseUrl}${path}`);
  return { status: response.status, body: await response.json() };
}

export async function postTransfer(api: RunningApi, body: unknown): Promise<{ status: number; body: any }> {
  const response = await fetch(`${api.baseUrl}/api/transfers`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
}

/** Sends every transfer at once and returns the HTTP status of each, in order. */
export async function sendAllAtOnce(api: RunningApi, transfers: TransferBody[]): Promise<number[]> {
  const responses = await Promise.all(transfers.map((transfer) => postTransfer(api, transfer)));
  return responses.map((response) => response.status);
}

/** Every wallet's balance, keyed by id, straight from the database. */
export async function balances(pool: Pool): Promise<Map<number, number>> {
  const result = await pool.query<{ id: number; balance_pence: string }>(
    'SELECT id, balance_pence FROM challenge_015.wallets ORDER BY id',
  );
  return new Map(result.rows.map((row) => [row.id, Number(row.balance_pence)]));
}

/** Balances as they should be: the seed plus every booked transfer in the ledger. */
export async function balancesFromLedger(pool: Pool, seeded: Map<number, number>): Promise<Map<number, number>> {
  const expected = new Map(seeded);
  const result = await pool.query<{ from_wallet_id: number; to_wallet_id: number; amount_pence: string }>(
    `SELECT from_wallet_id, to_wallet_id, amount_pence FROM challenge_015.transfers WHERE note LIKE 'test %'`,
  );
  for (const row of result.rows) {
    expected.set(row.from_wallet_id, expected.get(row.from_wallet_id)! - Number(row.amount_pence));
    expected.set(row.to_wallet_id, expected.get(row.to_wallet_id)! + Number(row.amount_pence));
  }
  return expected;
}

/** Transfers booked by the tests (their notes start with "test "). */
export async function bookedTestTransfers(pool: Pool): Promise<number> {
  const result = await pool.query<{ count: number }>(
    `SELECT COUNT(*)::int AS count FROM challenge_015.transfers WHERE note LIKE 'test %'`,
  );
  return result.rows[0].count;
}

/** The same pseudo-random mix of small transfers among wallets 1–8 on every run. */
export function friendsSettlingUp(count: number, seed = 15): TransferBody[] {
  let state = seed;
  const next = () => {
    state = (Math.imul(state, 1103515245) + 12345) >>> 0;
    return state >>> 8;
  };
  return Array.from({ length: count }, (_, i) => {
    const fromWalletId = 1 + (next() % 8);
    const toWalletId = 1 + ((fromWalletId + (next() % 7)) % 8);
    return { fromWalletId, toWalletId, amountPence: 100 + (next() % 400), note: `test mix ${i}` };
  });
}

/**
 * Runs `work` against a fresh API and returns how many deadlocks PostgreSQL
 * detected meanwhile (pg_stat_database.deadlocks). Closing the API's pool
 * makes its server processes exit and publish their statistics; the counter
 * is then read until it settles.
 */
export async function countDeadlocks<T>(admin: Pool, work: (api: RunningApi) => Promise<T>) {
  const before = await deadlocksSoFar(admin);
  const api = await startApi();
  let result: T;
  try {
    result = await work(api);
  } finally {
    await api.close();
  }
  await sleep(1000);
  let after = await deadlocksSoFar(admin);
  for (let attempt = 0; attempt < 4; attempt += 1) {
    await sleep(250);
    const again = await deadlocksSoFar(admin);
    if (again === after) break;
    after = again;
  }
  return { result, deadlocks: after - before, logs: api.logs };
}
