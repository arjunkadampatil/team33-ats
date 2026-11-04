-- Ensure status column exists on jobs, defaulting to 'open', with allowed values 'open' and 'closed'.
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed'));

-- Index on company_id and status for filtered job listings.
CREATE INDEX IF NOT EXISTS idx_jobs_company_status ON jobs (company_id, status);
