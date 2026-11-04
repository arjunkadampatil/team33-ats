DROP INDEX IF EXISTS idx_jobs_company_status;
ALTER TABLE jobs DROP COLUMN IF EXISTS status;

