CREATE TABLE IF NOT EXISTS subs (
  id TEXT PRIMARY KEY,
  endpoint TEXT NOT NULL,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  created INTEGER NOT NULL,
  seen INTEGER NOT NULL,
  -- what the push service answered last time (201 = accepted), to see why something didn't arrive
  last_sent INTEGER,
  last_status INTEGER,
  last_reason TEXT
);
CREATE TABLE IF NOT EXISTS jobs (
  sub TEXT NOT NULL,
  at INTEGER NOT NULL,
  payload TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS jobs_at ON jobs (at);
CREATE INDEX IF NOT EXISTS jobs_sub ON jobs (sub);
