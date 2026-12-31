CREATE TABLE IF NOT EXISTS intelligence_assessments (
  opportunity_id TEXT PRIMARY KEY REFERENCES opportunity_inbox(id),
  assessment_json TEXT NOT NULL,
  assessed_at TEXT NOT NULL,
  assessment_run_id TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS intelligence_runs (
  id TEXT PRIMARY KEY,
  ran_at TEXT NOT NULL,
  summary TEXT NOT NULL,
  assessment_count INTEGER NOT NULL,
  write_token TEXT NOT NULL
);
