-- Deterministic seed: twelve flatmates and club treasurers, £1,000.00 between
-- the first two and smaller balances for the rest (£6,400.00 in total).
INSERT INTO challenge_015.wallets (id, handle, owner_name, balance_pence, updated_at) VALUES
  (1,  'amira',   'Amira Khan',     100000, timestamptz '2025-06-02 09:00:00+00'),
  (2,  'jon',     'Jon Reyes',      100000, timestamptz '2025-06-02 09:00:00+00'),
  (3,  'priya',   'Priya Shah',      50000, timestamptz '2025-06-02 09:00:00+00'),
  (4,  'tomasz',  'Tomasz Nowak',    50000, timestamptz '2025-06-02 09:00:00+00'),
  (5,  'grace',   'Grace Okafor',    40000, timestamptz '2025-06-02 09:00:00+00'),
  (6,  'kwame',   'Kwame Mensah',    40000, timestamptz '2025-06-02 09:00:00+00'),
  (7,  'elin',    'Elin Jones',      40000, timestamptz '2025-06-02 09:00:00+00'),
  (8,  'mateo',   'Mateo Silva',     40000, timestamptz '2025-06-02 09:00:00+00'),
  (9,  'sofia',   'Sofia Rossi',     40000, timestamptz '2025-06-02 09:00:00+00'),
  (10, 'callum',  'Callum Fraser',   40000, timestamptz '2025-06-02 09:00:00+00'),
  (11, 'hana',    'Hana Sato',       50000, timestamptz '2025-06-02 09:00:00+00'),
  (12, 'rory',    'Rory Doyle',      50000, timestamptz '2025-06-02 09:00:00+00');

-- A few settled transfers from earlier in the week (already reflected in the balances above).
INSERT INTO challenge_015.transfers (from_wallet_id, to_wallet_id, amount_pence, note, risk_score, created_at) VALUES
  (1, 2, 1250, 'Pizza night', 3, timestamptz '2025-06-01 19:42:10+00'),
  (2, 1, 1250, 'Pizza night (my round)', 3, timestamptz '2025-06-01 21:05:44+00'),
  (5, 6, 3000, 'Five-a-side pitch', 7, timestamptz '2025-06-01 17:12:03+00'),
  (6, 5, 3000, 'Pitch refund', 7, timestamptz '2025-06-02 08:30:19+00');
