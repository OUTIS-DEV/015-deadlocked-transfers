import express, { Router } from 'express';
import type { Logger } from '../logger.js';
import { InsufficientFundsError, InvalidTransferError, UnknownWalletError } from './errors.js';
import type { TransfersService } from './transfers.service.js';
import { parseTransferRequest } from './validate.js';
import type { WalletsRepository } from './wallets.repository.js';

type PgError = Error & { code?: string; detail?: string };

export function walletRoutes({ wallets, log }: { wallets: WalletsRepository; log: Logger }) {
  const router = Router();

  router.get('/', async (_req, res, next) => {
    try {
      res.json(await wallets.list());
    } catch (error) {
      next(error);
    }
  });

  router.get('/:id', async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      const wallet = Number.isInteger(id) ? await wallets.find(id) : undefined;
      if (!wallet) {
        log(`[wallets] unknown wallet ${req.params.id}`);
        res.status(404).json({ error: 'not_found', message: `No wallet ${req.params.id}` });
        return;
      }
      res.json({ wallet, recentTransfers: await wallets.recentTransfers(id) });
    } catch (error) {
      next(error);
    }
  });

  return router;
}

export function transferRoutes({ transfers, log }: { transfers: TransfersService; log: Logger }) {
  const router = Router();
  router.use(express.json({ limit: '10kb' }));

  router.post('/', async (req, res) => {
    let label = 'transfer';
    try {
      const request = parseTransferRequest(req.body);
      label = `#${request.fromWalletId} → #${request.toWalletId} ${request.amountPence}p`;
      const started = Date.now();
      const receipt = await transfers.transfer(request);
      log(`[transfers] ${label} ok · transfer ${receipt.transfer.id} · risk ${receipt.transfer.riskScore} · ${Date.now() - started} ms`);
      res.status(201).json(receipt);
    } catch (error) {
      if (error instanceof InvalidTransferError) {
        res.status(400).json({ error: 'invalid_transfer', message: error.message });
        return;
      }
      if (error instanceof UnknownWalletError) {
        res.status(404).json({ error: 'unknown_wallet', message: error.message });
        return;
      }
      if (error instanceof InsufficientFundsError) {
        log(`[transfers] ${label} declined · insufficient funds (${error.balancePence}p available)`);
        res.status(422).json({ error: 'insufficient_funds', message: 'Not enough money in this wallet' });
        return;
      }
      // Anything else is unexpected: nothing was booked, so the customer is asked to try again.
      const pgError = error as PgError;
      log(
        `[transfers] ${label} FAILED · ${pgError.message}${pgError.code ? ` (${pgError.code})` : ''}`
        + `${pgError.detail ? `\n    ${pgError.detail.replace(/\n/g, '\n    ')}` : ''}`,
      );
      res.status(503).json({ error: 'transfer_failed', message: 'The transfer could not be completed. Please try again.' });
    }
  });

  return router;
}
