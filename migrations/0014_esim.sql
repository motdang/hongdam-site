-- hongdam.net/esim — eSIMs sold on the spot (functions/api/esim/[[path]].js), in D1 hongdam-tasks (bound as TASKS).
-- The order itself is a row in svc_buy (card 'esim', opt 'esim-fee'), so the tracker, the team's state moves and
-- the price walk read it as they read every other order. This table holds what only an eSIM has.
CREATE TABLE IF NOT EXISTS esim (
  ref TEXT PRIMARY KEY,            -- HD-xxxxxx, the svc_buy ref
  country TEXT NOT NULL,           -- data/esim.json country id (ISO code, or asia / europe)
  plan TEXT NOT NULL,              -- the wholesale account's package code
  plan_name TEXT NOT NULL,         -- "Japan · 5 GB · 15 days", for the buyer and the team
  cost_usd REAL NOT NULL,          -- what the wholesale account charges
  price INTEGER NOT NULL,          -- baht the buyer pays
  fee INTEGER NOT NULL,            -- baht of that kept by Hongdam: the walked esim-fee when the order was made
  k TEXT UNIQUE,                   -- SHA-256 of the buyer's keep key (the ?k= link); the key goes to the buyer's page, this column holds its hash
  vendor_order TEXT,               -- the wholesale account's order number
  iccid TEXT,
  lpa TEXT,                        -- LPA:1$<SM-DP+ address>$<activation code>: the eSIM itself; private
  state TEXT NOT NULL DEFAULT 'booked', -- booked · paid · ordering · ordered (asked the account, profile not back yet) · issued · failed
  why TEXT,                        -- the account's error, when failed
  created_at TEXT NOT NULL,
  issued_at TEXT
);
CREATE INDEX IF NOT EXISTS esim_state ON esim (state, created_at);
