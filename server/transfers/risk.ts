import { setTimeout as sleep } from 'node:timers/promises';
import type { PoolClient } from 'pg';
import { config } from '../config.js';
import type { TransferRequest } from './types.js';

/**
 * Scores a transfer for fraud before it is booked: how much the payer has
 * sent in the last hour, and how large this payment is compared with that.
 * The scoring model itself runs in-process; RISK_CHECK_MS stands in for the
 * time it takes (about 20 ms in production).
 */
export async function scoreTransfer(client: PoolClient, request: TransferRequest): Promise<number> {
  const recent = await client.query<{ sent: string; count: number }>(
    `SELECT COALESCE(SUM(amount_pence), 0) AS sent, COUNT(*)::int AS count
     FROM challenge_015.transfers
     WHERE from_wallet_id = $1 AND created_at > now() - interval '1 hour'`,
    [request.fromWalletId],
  );
  const sentLastHour = Number(recent.rows[0].sent);
  const transfersLastHour = recent.rows[0].count;

  if (config.riskCheckMs > 0) await sleep(config.riskCheckMs);

  const sizeScore = Math.min(40, Math.round(request.amountPence / 2_500));
  const velocityScore = Math.min(40, transfersLastHour * 2 + Math.round(sentLastHour / 10_000));
  return Math.min(99, 1 + sizeScore + velocityScore);
}
