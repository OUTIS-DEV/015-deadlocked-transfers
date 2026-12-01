// Transfers under load: many transfers at the same time, including payments
// crossing in opposite directions. These tests fail on the starter until the bug is fixed.
import { createPool, type Pool } from '../server/db.js';
import {
  balances, balancesFromLedger, bookedTestTransfers, countDeadlocks, friendsSettlingUp, resetWallets,
  SEEDED_TOTAL_PENCE, sendAllAtOnce, totalBalance, type TransferBody,
} from './helpers';

let admin: Pool;

beforeAll(() => {
  admin = createPool();
});

afterAll(async () => {
  await admin?.end();
});

beforeEach(async () => {
  await resetWallets(admin);
});

describe('transfers at the same time', () => {
  it('books 40 crossing transfers between two friends without a single deadlock', async () => {
    const transfers: TransferBody[] = Array.from({ length: 40 }, (_, i) => (
      i % 2 === 0
        ? { fromWalletId: 1, toWalletId: 2, amountPence: 300, note: `test 1→2 ${i}` }
        : { fromWalletId: 2, toWalletId: 1, amountPence: 200, note: `test 2→1 ${i}` }
    ));

    const { result: statuses, deadlocks } = await countDeadlocks(admin, (api) => sendAllAtOnce(api, transfers));

    expect(statuses.filter((status) => status !== 201), 'failed transfers').toEqual([]);
    expect(deadlocks, 'deadlocks detected by PostgreSQL').toBe(0);
    const now = await balances(admin);
    expect([now.get(1), now.get(2)]).toEqual([100000 - 20 * 100, 100000 + 20 * 100]);
    expect(await totalBalance(admin)).toBe(SEEDED_TOTAL_PENCE);
  });

  it('books a busy mix of 80 transfers among eight wallets, all of them, with no deadlocks', async () => {
    const seeded = await balances(admin);
    const { result: statuses, deadlocks } = await countDeadlocks(admin, (api) => sendAllAtOnce(api, friendsSettlingUp(80)));

    expect(statuses.filter((status) => status !== 201), 'failed transfers').toEqual([]);
    expect(deadlocks, 'deadlocks detected by PostgreSQL').toBe(0);
    expect(await bookedTestTransfers(admin)).toBe(80);
    expect(await balances(admin)).toEqual(await balancesFromLedger(admin, seeded));
    expect(await totalBalance(admin)).toBe(SEEDED_TOTAL_PENCE);
  });

  it('books transfers that go round in a circle (3 → 4 → 5 → 3) with no deadlocks', async () => {
    const circle: TransferBody[] = Array.from({ length: 30 }, (_, i) => {
      const [fromWalletId, toWalletId] = [[3, 4], [4, 5], [5, 3]][i % 3];
      return { fromWalletId, toWalletId, amountPence: 500, note: `test circle ${i}` };
    });

    const { result: statuses, deadlocks } = await countDeadlocks(admin, (api) => sendAllAtOnce(api, circle));

    expect(statuses.filter((status) => status !== 201), 'failed transfers').toEqual([]);
    expect(deadlocks, 'deadlocks detected by PostgreSQL').toBe(0);
    const now = await balances(admin);
    expect([now.get(3), now.get(4), now.get(5)]).toEqual([50000, 50000, 40000]);
  });
});
