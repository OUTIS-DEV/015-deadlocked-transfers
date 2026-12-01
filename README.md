# CompileFox — Deadlocked Transfers

Potluck is a wallet app that flatmates, sports clubs and friends use to settle up with each other instantly. On busy evenings, support gets a stream of messages saying a payment "failed, please try again", and pressing the button a second time usually works. Nobody loses money, but more and more people see the error, and Friday nights are getting worse. Find out why transfers fail under load and fix it without changing what the API returns.

This project is intentionally broken. Every transfer works when it is the only one; the money always adds up. The problem only shows when many transfers run at the same time.

## Requirements

- Node.js 20+
- npm
- Docker with Compose, or PostgreSQL 16

The supplied database credentials and local API are for this challenge on your own machine only. Do not reuse them for a shared or production service.

## Start locally with Docker

From this project root:

```bash
npm ci
cp .env.example .env
docker compose up -d --wait
npm run db:setup
npm run api
```

`db:setup` creates an isolated `challenge_015` schema with 12 wallets holding £6,400.00 between them. Rerunning it resets that schema only. The API and the wallet screen listen on `127.0.0.1:3015`: open `http://127.0.0.1:3015` to send a payment by hand.

For a local PostgreSQL installation, create a dedicated database and user for this challenge, set `DATABASE_URL` in `.env`, then run `npm run db:setup`.

## Incident

From the support team's weekly summary:

> 214 "transfer failed, please try again" complaints this week, 160 of them on Friday and Saturday evening. Always a 503, never a wrong balance. It never happens when we test one payment at a time. Engineering say the database is healthy, but its log is full of errors we don't understand.

Reproduce it with the API running in one terminal and, in a second terminal:

```bash
npm run load               # 48 transfers at each concurrency level: 1, 2, 4, 8, 16
npm run load -- 1 32       # choose your own levels
npm run balances           # every wallet's balance and the total
```

`npm run load` prints how many transfers succeeded at each level, how many failed, the money in all wallets before and after, and how many deadlocks PostgreSQL itself detected while it ran.

Then read the evidence:

- the API log in the first terminal: every failed transfer is logged with the database's error message and detail;
- PostgreSQL's own log: `docker compose logs postgres` (with a local installation, look in its log directory);
- `pg_stat_database.deadlocks` and `pg_locks`, from `psql "$DATABASE_URL"`.

## API

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/wallets` | `{ wallets: [{ id, handle, ownerName, balancePence, updatedAt }], totalPence }` |
| GET | `/api/wallets/:id` | `{ wallet, recentTransfers }`, `404` if unknown |
| POST | `/api/transfers` | body `{ fromWalletId, toWalletId, amountPence, note? }` → `201 { transfer, from, to }`; `400` invalid body, `404` unknown wallet, `422` not enough money, `503` the transfer could not be completed |
| GET | `/api/health` | `{ ok: true }` |

Keep these responses as they are: the mobile apps depend on them. A transfer either books completely (debit, credit and ledger entry) or not at all, and a wallet can never go below zero.

## Tests

```bash
npm test
```

The suite needs PostgreSQL and `DATABASE_URL` (it loads the schema and seed itself). The wallet and transfer contract tests pass on the starter. The concurrency tests are expected to fail until the bug is fixed: they send many transfers at the same time, including payments crossing in opposite directions, and require every one to succeed, PostgreSQL to report zero deadlocks, and the total to stay £6,400.00.

## Project map

- `server/transfers/` — validation, the transfer service (the database transaction), the risk check, wallet queries and the routes
- `server/database/` — schema and deterministic seed
- `web/` — the wallet screen
- `scripts/load-transfers.ts` — sends transfers at increasing concurrency and reports failures and deadlocks
- `scripts/balances.ts` — prints every balance and the total
- `tests/` — public API and concurrency contracts

## Hints

1. Which two statements does PostgreSQL name in the deadlock report, and which rows were they waiting for?
2. Take two transfers that fail together. Write down, step by step, which wallet row each one locks first and which it waits for next.
3. If every transfer took its locks in the same order, could two of them ever wait for each other?
