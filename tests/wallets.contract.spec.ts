// The wallets and transfers API contract. These tests pass on the starter and must keep passing.
import {
  balances, bookedTestTransfers, getJson, postTransfer, resetWallets, SEEDED_TOTAL_PENCE, startApi, totalBalance,
  type RunningApi,
} from './helpers';

let api: RunningApi;

beforeAll(async () => {
  api = await startApi();
});

afterAll(async () => {
  await api?.close();
});

beforeEach(async () => {
  await resetWallets(api.pool);
});

describe('GET /api/wallets', () => {
  it('lists every wallet with its balance and the total', async () => {
    const { status, body } = await getJson(api, '/api/wallets');

    expect(status).toBe(200);
    expect(body.wallets).toHaveLength(12);
    expect(body.totalPence).toBe(SEEDED_TOTAL_PENCE);
    expect(body.wallets[0]).toEqual({
      id: 1,
      handle: 'amira',
      ownerName: 'Amira Khan',
      balancePence: 100000,
      updatedAt: '2025-06-02T09:00:00.000Z',
    });
  });

  it('returns one wallet with its recent transfers, and 404 for an unknown one', async () => {
    const { status, body } = await getJson(api, '/api/wallets/5');
    expect(status).toBe(200);
    expect(body.wallet).toMatchObject({ id: 5, handle: 'grace', balancePence: 40000 });
    expect(body.recentTransfers.map((transfer: { note: string }) => transfer.note)).toEqual(['Pitch refund', 'Five-a-side pitch']);

    expect((await getJson(api, '/api/wallets/99')).status).toBe(404);
  });
});

describe('POST /api/transfers', () => {
  it('moves money between two wallets and records it in the ledger', async () => {
    const { status, body } = await postTransfer(api, { fromWalletId: 1, toWalletId: 2, amountPence: 1250, note: 'test pizza' });

    expect(status).toBe(201);
    expect(body).toEqual({
      transfer: {
        id: expect.any(Number),
        fromWalletId: 1,
        toWalletId: 2,
        amountPence: 1250,
        note: 'test pizza',
        riskScore: expect.any(Number),
        createdAt: expect.any(String),
      },
      from: { id: 1, balancePence: 98750 },
      to: { id: 2, balancePence: 101250 },
    });
    const now = await balances(api.pool);
    expect([now.get(1), now.get(2)]).toEqual([98750, 101250]);
    expect(await bookedTestTransfers(api.pool)).toBe(1);
  });

  it('works in both directions, one after the other, and keeps the total', async () => {
    expect((await postTransfer(api, { fromWalletId: 3, toWalletId: 4, amountPence: 900, note: 'test there' })).status).toBe(201);
    expect((await postTransfer(api, { fromWalletId: 4, toWalletId: 3, amountPence: 400, note: 'test back' })).status).toBe(201);

    const now = await balances(api.pool);
    expect([now.get(3), now.get(4)]).toEqual([49500, 50500]);
    expect(await totalBalance(api.pool)).toBe(SEEDED_TOTAL_PENCE);
  });

  it('declines a transfer the payer cannot cover and books nothing', async () => {
    const { status, body } = await postTransfer(api, { fromWalletId: 5, toWalletId: 6, amountPence: 40001, note: 'test too much' });

    expect(status).toBe(422);
    expect(body.error).toBe('insufficient_funds');
    expect((await balances(api.pool)).get(5)).toBe(40000);
    expect(await bookedTestTransfers(api.pool)).toBe(0);
  });

  it.each([
    [{ fromWalletId: 1, toWalletId: 99, amountPence: 100, note: 'test' }, 'payee'],
    [{ fromWalletId: 99, toWalletId: 1, amountPence: 100, note: 'test' }, 'payer'],
  ])('returns 404 for an unknown %s and books nothing', async (body, _who) => {
    const response = await postTransfer(api, body);
    expect(response.status).toBe(404);
    expect(response.body.error).toBe('unknown_wallet');
    expect(await totalBalance(api.pool)).toBe(SEEDED_TOTAL_PENCE);
    expect((await balances(api.pool)).get(1)).toBe(100000);
  });

  it.each([
    [{ fromWalletId: 1, toWalletId: 1, amountPence: 100 }, /different/],
    [{ fromWalletId: 1, toWalletId: 2, amountPence: 0 }, /amountPence/],
    [{ fromWalletId: 1, toWalletId: 2, amountPence: 12.5 }, /amountPence/],
    [{ fromWalletId: 1, toWalletId: 2, amountPence: 250001 }, /amountPence/],
    [{ fromWalletId: '1', toWalletId: 2, amountPence: 100 }, /fromWalletId/],
    [{ fromWalletId: 1, toWalletId: 2, amountPence: 100, note: 'x'.repeat(141) }, /note/],
  ])('rejects %j with 400', async (body, message) => {
    const response = await postTransfer(api, body);
    expect(response.status).toBe(400);
    expect(response.body.error).toBe('invalid_transfer');
    expect(response.body.message).toMatch(message);
  });

  it('rejects a body that is not JSON with 400', async () => {
    expect((await postTransfer(api, '{not json')).status).toBe(400);
  });
});
