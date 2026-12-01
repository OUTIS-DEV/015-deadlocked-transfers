import type { Pool } from '../db.js';
import type { Transfer, Wallet } from './types.js';

type WalletRow = { id: number; handle: string; owner_name: string; balance_pence: string; updated_at: Date };

function toWallet(row: WalletRow): Wallet {
  return {
    id: row.id,
    handle: row.handle,
    ownerName: row.owner_name,
    balancePence: Number(row.balance_pence),
    updatedAt: row.updated_at.toISOString(),
  };
}

const WALLET_COLUMNS = 'id, handle, owner_name, balance_pence, updated_at';

export function walletsRepository(pool: Pool) {
  return {
    async list(): Promise<{ wallets: Wallet[]; totalPence: number }> {
      const result = await pool.query<WalletRow>(`SELECT ${WALLET_COLUMNS} FROM challenge_015.wallets ORDER BY id`);
      const wallets = result.rows.map(toWallet);
      return { wallets, totalPence: wallets.reduce((sum, wallet) => sum + wallet.balancePence, 0) };
    },

    async find(id: number): Promise<Wallet | undefined> {
      const result = await pool.query<WalletRow>(`SELECT ${WALLET_COLUMNS} FROM challenge_015.wallets WHERE id = $1`, [id]);
      return result.rows[0] ? toWallet(result.rows[0]) : undefined;
    },

    /** The latest transfers in or out of one wallet, newest first. */
    async recentTransfers(id: number, limit = 20): Promise<Transfer[]> {
      const result = await pool.query<{
        id: string; from_wallet_id: number; to_wallet_id: number; amount_pence: string;
        note: string; risk_score: number; created_at: Date;
      }>(
        `SELECT id, from_wallet_id, to_wallet_id, amount_pence, note, risk_score, created_at
         FROM challenge_015.transfers
         WHERE from_wallet_id = $1 OR to_wallet_id = $1
         ORDER BY created_at DESC, id DESC
         LIMIT $2`,
        [id, limit],
      );
      return result.rows.map((row) => ({
        id: Number(row.id),
        fromWalletId: row.from_wallet_id,
        toWalletId: row.to_wallet_id,
        amountPence: Number(row.amount_pence),
        note: row.note,
        riskScore: row.risk_score,
        createdAt: row.created_at.toISOString(),
      }));
    },
  };
}

export type WalletsRepository = ReturnType<typeof walletsRepository>;
