-- Revert candidate role support on users.
DELETE FROM users WHERE role = 'candidate' OR company_id IS NULL;

ALTER TABLE users DROP COLUMN IF EXISTS name;
ALTER TABLE users ALTER COLUMN company_id SET NOT NULL;

ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check
  CHECK (role IN ('admin', 'recruiter', 'interviewer'));
