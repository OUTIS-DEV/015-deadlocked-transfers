import type { Pool, PoolClient } from 'pg';
import { InsufficientFundsError, UnknownWalletError } from './errors.js';
import { scoreTransfer } from './risk.js';
import type { Transfer, TransferReceipt, TransferRequest } from './types.js';

type WalletRow = { id: number; balance_pence: string };
type TransferRow = {
  id: string;
  from_wallet_id: number;
  to_wallet_id: number;
  amount_pence: string;
  note: string;
  risk_score: number;
  created_at: Date;
};

function toTransfer(row: TransferRow): Transfer {
  return {
    id: Number(row.id),
    fromWalletId: row.from_wallet_id,
    toWalletId: row.to_wallet_id,
    amountPence: Number(row.amount_pence),
    note: row.note,
    riskScore: row.risk_score,
    createdAt: row.created_at.toISOString(),
  };
}

/** Locks one wallet row until the transaction ends and returns its balance. */
async function lockWallet(client: PoolClient, walletId: number): Promise<WalletRow | undefined> {
  const result = await client.query<WalletRow>(
    'SELECT id, balance_pence FROM challenge_015.wallets WHERE id = $1 FOR UPDATE',
    [walletId],
  );
  return result.rows[0];
}

export function transfersService(pool: Pool) {
  return {
    /**
     * Moves money from one wallet to another in a single transaction:
     * debit, credit and the ledger entry all commit together or not at all.
     */
    async transfer(request: TransferRequest): Promise<TransferReceipt> {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');

        // Lock the payer's wallet first, so two payments from the same wallet
        // cannot both spend the same balance.
        const from = await lockWallet(client, request.fromWalletId);
        if (!from) throw new UnknownWalletError(request.fromWalletId);
        if (Number(from.balance_pence) < request.amountPence) {
          throw new InsufficientFundsError(from.id, Number(from.balance_pence), request.amountPence);
        }

        const riskScore = await scoreTransfer(client, request);

        // Then lock the payee's wallet before crediting it.
        const to = await lockWallet(client, request.toWalletId);
        if (!to) throw new UnknownWalletError(request.toWalletId);

        const debited = await client.query<WalletRow>(
          `UPDATE challenge_015.wallets
           SET balance_pence = balance_pence - $2, updated_at = now()
           WHERE id = $1
           RETURNING id, balance_pence`,
          [request.fromWalletId, request.amountPence],
        );
        const credited = await client.query<WalletRow>(
          `UPDATE challenge_015.wallets
           SET balance_pence = balance_pence + $2, updated_at = now()
           WHERE id = $1
           RETURNING id, balance_pence`,
          [request.toWalletId, request.amountPence],
        );
        const saved = await client.query<TransferRow>(
          `INSERT INTO challenge_015.transfers (from_wallet_id, to_wallet_id, amount_pence, note, risk_score)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING id, from_wallet_id, to_wallet_id, amount_pence, note, risk_score, created_at`,
          [request.fromWalletId, request.toWalletId, request.amountPence, request.note, riskScore],
        );

        await client.query('COMMIT');
        return {
          transfer: toTransfer(saved.rows[0]),
          from: { id: debited.rows[0].id, balancePence: Number(debited.rows[0].balance_pence) },
          to: { id: credited.rows[0].id, balancePence: Number(credited.rows[0].balance_pence) },
        };
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    },
  };
}

export type TransfersService = ReturnType<typeof transfersService>;
