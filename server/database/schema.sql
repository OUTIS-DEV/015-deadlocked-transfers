-- Potluck wallets: balances and the transfer ledger.
-- Rerunning this file resets the challenge_015 schema only.
DROP SCHEMA IF EXISTS challenge_015 CASCADE;
CREATE SCHEMA challenge_015;

CREATE TABLE challenge_015.wallets (
  id integer PRIMARY KEY,
  handle text NOT NULL UNIQUE,
  owner_name text NOT NULL,
  -- Money is stored in whole pence. A wallet can never go overdrawn.
  balance_pence bigint NOT NULL CHECK (balance_pence >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE challenge_015.transfers (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  from_wallet_id integer NOT NULL REFERENCES challenge_015.wallets (id),
  to_wallet_id integer NOT NULL REFERENCES challenge_015.wallets (id),
  amount_pence bigint NOT NULL CHECK (amount_pence > 0),
  note text NOT NULL DEFAULT '',
  risk_score integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (from_wallet_id <> to_wallet_id)
);

CREATE INDEX transfers_from_idx ON challenge_015.transfers (from_wallet_id, created_at);
CREATE INDEX transfers_to_idx ON challenge_015.transfers (to_wallet_id, created_at);
