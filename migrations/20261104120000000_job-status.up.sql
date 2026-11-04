-- The status column already exists in migrations/20260920102426000_initial-schema.up.sql.
-- This migration adds an index to optimize filtered job listings by company and status.
CREATE INDEX IF NOT EXISTS idx_jobs_company_status ON jobs (company_id, status);
