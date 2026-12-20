-- Box Window GP studio passes (functions/api/box-window/). One row per PayPal order.
-- status: new (sent to PayPal), paid (capture COMPLETED for this ref, amount and currency), declined, revoked (refund or reversal).
CREATE TABLE IF NOT EXISTS bw_pass (
  ref TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  amount TEXT NOT NULL,
  cur TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new',
  capture TEXT,
  at TEXT NOT NULL,
  paid_at TEXT,
  country TEXT
);
CREATE INDEX IF NOT EXISTS bw_pass_capture ON bw_pass (capture);
