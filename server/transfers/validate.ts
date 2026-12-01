import { InvalidTransferError } from './errors.js';
import type { TransferRequest } from './types.js';

/** Largest single transfer: £2,500.00. */
export const MAX_TRANSFER_PENCE = 250_000;

function walletId(value: unknown, name: string): number {
  if (!Number.isInteger(value) || (value as number) < 1) {
    throw new InvalidTransferError(`${name} must be a wallet id (a whole number of 1 or more)`);
  }
  return value as number;
}

/** Validates the JSON body of POST /api/transfers. */
export function parseTransferRequest(body: unknown): TransferRequest {
  if (typeof body !== 'object' || body === null) {
    throw new InvalidTransferError('Send a JSON object');
  }
  const input = body as Record<string, unknown>;
  const fromWalletId = walletId(input.fromWalletId, 'fromWalletId');
  const toWalletId = walletId(input.toWalletId, 'toWalletId');
  if (fromWalletId === toWalletId) {
    throw new InvalidTransferError('fromWalletId and toWalletId must be different wallets');
  }
  const amountPence = input.amountPence;
  if (!Number.isInteger(amountPence) || (amountPence as number) < 1 || (amountPence as number) > MAX_TRANSFER_PENCE) {
    throw new InvalidTransferError(`amountPence must be a whole number from 1 to ${MAX_TRANSFER_PENCE}`);
  }
  const note = input.note ?? '';
  if (typeof note !== 'string' || note.length > 140) {
    throw new InvalidTransferError('note must be text of 140 characters or fewer');
  }
  return { fromWalletId, toWalletId, amountPence: amountPence as number, note: note.trim() };
}
