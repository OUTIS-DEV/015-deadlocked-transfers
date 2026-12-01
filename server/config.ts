import { existsSync, readFileSync } from 'node:fs';

// Minimal .env loader so the project has no extra runtime dependencies.
if (existsSync('.env')) {
  for (const line of readFileSync('.env', 'utf8').split('\n')) {
    const match = /^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (match && process.env[match[1]] === undefined) process.env[match[1]] = match[2];
  }
}

export function databaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error('DATABASE_URL is required. Copy .env.example to .env and start PostgreSQL.');
  }
  return url;
}

export const config = {
  port: Number(process.env.PORT ?? 3015),
  /** How long the risk engine takes to score one transfer (see server/transfers/risk.ts). */
  riskCheckMs: Number(process.env.RISK_CHECK_MS ?? 20),
};
