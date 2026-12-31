CREATE TABLE IF NOT EXISTS opportunity_inbox (
  id TEXT PRIMARY KEY,
  identity TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  source_url TEXT NOT NULL,
  source TEXT NOT NULL,
  category TEXT NOT NULL,
  evidence TEXT NOT NULL,
  rationale TEXT NOT NULL,
  offer TEXT NOT NULL,
  budget TEXT NOT NULL DEFAULT '',
  next_action TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','imported','dismissed')),
  first_seen TEXT NOT NULL,
  first_run_id TEXT NOT NULL,
  last_seen TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS opportunity_inbox_status_idx ON opportunity_inbox(status,last_seen);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS scan_runs (
  id TEXT PRIMARY KEY,
  ran_at TEXT NOT NULL,
  summary TEXT NOT NULL,
  candidate_count INTEGER NOT NULL,
  added INTEGER NOT NULL
);
