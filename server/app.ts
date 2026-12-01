import express, { type ErrorRequestHandler } from 'express';
import { fileURLToPath } from 'node:url';
import type { Pool } from './db.js';
import { consoleLogger, type Logger } from './logger.js';
import { transferRoutes, walletRoutes } from './transfers/routes.js';
import { transfersService } from './transfers/transfers.service.js';
import { walletsRepository } from './transfers/wallets.repository.js';

export type AppOptions = {
  pool: Pool;
  log?: Logger;
};

const webRoot = fileURLToPath(new URL('../web/', import.meta.url));

export function createApp({ pool, log = consoleLogger }: AppOptions) {
  const app = express();
  app.disable('x-powered-by');

  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });
  app.use('/api/wallets', walletRoutes({ wallets: walletsRepository(pool), log }));
  app.use('/api/transfers', transferRoutes({ transfers: transfersService(pool), log }));
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'not_found', message: 'Unknown API route' });
  });

  // The Potluck wallet screen (plain HTML and JavaScript).
  app.use(express.static(webRoot));

  const onError: ErrorRequestHandler = (error, _req, res, _next) => {
    if (error?.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'invalid_transfer', message: 'Send a JSON object' });
      return;
    }
    log(`[error] ${error instanceof Error ? error.message : String(error)}`);
    res.status(500).json({ error: 'internal_error', message: 'Something went wrong' });
  };
  app.use(onError);

  return app;
}
