-- Allow candidate accounts without a company_id and store display name.
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check
  CHECK (role IN ('admin', 'recruiter', 'interviewer', 'candidate'));

ALTER TABLE users ALTER COLUMN company_id DROP NOT NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS name text NOT NULL DEFAULT '';
