# Production Demo Seed - Verification Commands

**Branch:** `feat/production-demo-data-seed`  
**Node Version:** 24.x required  
**Package Manager:** pnpm 12.23.0

---

## Prerequisites

Ensure you're using the correct Node version:

```powershell
node --version
# Should output: v24.x.x
```

If using a different version, switch to Node 24 before proceeding.

---

## 1. Install Dependencies

```powershell
# From repository root
cd D:\team-33

# Install all dependencies
pnpm install

# Verify pdf-lib was installed
Test-Path node_modules\pdf-lib
# Should output: True
```

---

## 2. TypeScript Compilation and Linting

```powershell
# Type check all TypeScript files
pnpm run typecheck

# Lint the codebase
pnpm run lint

# Check for module boundary violations
make boundaries
```

**Expected:** All checks should pass with no errors.

---

## 3. Verify db/seed.ts Unchanged

```powershell
# Check git diff for db/seed.ts
git diff db/seed.ts

# Should output nothing (no changes)
```

---

## 4. Local Database Setup

```powershell
# Start local Postgres and services
make up

# Apply migrations
make migrate

# Run standard seed
make seed

# Verify database is populated
# (Use psql or database client to check companies and users tables)
```

---

## 5. Test Script Help

```powershell
node db/seed-production-demo.ts --help
```

**Expected output:**
```
Production Demo Data Seeder

Usage: node db/seed-production-demo.ts [options]

Options:
  --dry-run              Preview what would be created without making changes
  --confirm-production   Required flag to write to production databases
  --help, -h             Show this help message
...
```

---

## 6. Dry Run Against Local Database

```powershell
# Set local database URL
$env:DATABASE_URL = "postgresql://postgres:postgres@localhost:5432/ats"

# Run dry-run mode
node db/seed-production-demo.ts --dry-run
```

**Expected output:**
```
======================================================================
Production Demo Data Seeder
======================================================================

⚠️  DRY RUN MODE - No database writes will be performed

⚠️  No TARGET_COMPANY_ID configured - auto-selecting company

✓ Auto-selected company: Northwind Talent (...)
✓ Found 5 recruiter(s) for this company

Creating 5 demo jobs...
  [DRY RUN] Would create job: Junior Full Stack Developer
  [DRY RUN] Would create job: Machine Learning Engineer
  [DRY RUN] Would create job: Backend Software Engineer
  [DRY RUN] Would create job: Frontend Developer
  [DRY RUN] Would create job: Data Analyst

Creating 35 demo candidates with PDF resumes...
  [DRY RUN] Would create candidate: Sarah Johnson
  [DRY RUN] Would create candidate: Michael Chen
  ...

Creating applications...
  [DRY RUN] Would create application: Sarah Johnson → Junior Full Stack Developer
  ...

======================================================================
Summary
======================================================================
Jobs: 5
Candidates: 35
Applications: ...
PDF Resumes (local): ./resumes-demo/

Note: PDFs are generated locally for reference only.
...

✓ Dry run completed successfully. No database changes were made.
```

**Verify:** No database writes occurred (check tables are unchanged).

---

## 7. Actual Seed Against Local Database

```powershell
# Run actual seed (no --confirm-production needed for localhost)
node db/seed-production-demo.ts
```

**Expected output:**
```
======================================================================
Production Demo Data Seeder
======================================================================

⚠️  No TARGET_COMPANY_ID configured - auto-selecting company

✓ Auto-selected company: Northwind Talent (...)
✓ Found 5 recruiter(s) for this company

✓ Created PDF output directory: ./resumes-demo

✓ Transaction started

Creating 5 demo jobs...
  ✓ Created: Junior Full Stack Developer
  ✓ Created: Machine Learning Engineer
  ✓ Created: Backend Software Engineer
  ✓ Created: Frontend Developer
  ✓ Created: Data Analyst

Creating 35 demo candidates with PDF resumes...
  ✓ Created: Sarah Johnson (PDF saved locally: ./resumes-demo/demo-candidate-1_at_democandidates.test.pdf)
  ✓ Created: Michael Chen (PDF saved locally: ./resumes-demo/demo-candidate-2_at_democandidates.test.pdf)
  ...

Creating applications...
  ✓ Created: ... applications

✓ Transaction committed successfully

======================================================================
Summary
======================================================================
Jobs: 5
Candidates: 35
Applications: ...
PDF Resumes (local): ./resumes-demo/

...

✓ Production demo data seeded successfully!
```

---

## 8. Verify PDFs Generated

```powershell
# List PDF files
Get-ChildItem .\resumes-demo\*.pdf | Select-Object Name, Length

# Count PDFs
(Get-ChildItem .\resumes-demo\*.pdf).Count
# Should output: 35
```

**Manual verification:**
- Open a few PDFs to verify they're valid, readable documents
- Check that each PDF contains the candidate's name and resume content
- Verify professional layout with sections (Education, Skills, Experience, etc.)

---

## 9. Verify Database Records

Connect to the database and run queries:

```sql
-- Check demo jobs were created
SELECT id, title, company_id 
FROM jobs 
WHERE description LIKE '%demo-seed-v1%';
-- Should return 5 jobs

-- Check demo candidates were created
SELECT id, name, email, company_id 
FROM candidates 
WHERE email LIKE 'demo-candidate-%@democandidates.test';
-- Should return 35 candidates

-- Check resume_text is populated
SELECT id, name, LENGTH(resume_text) as resume_length 
FROM candidates 
WHERE email LIKE 'demo-candidate-%@democandidates.test'
LIMIT 5;
-- resume_length should be ~500-1500 characters

-- Check applications were created
SELECT a.id, c.name as candidate_name, j.title as job_title
FROM applications a
JOIN candidates c ON c.id = a.candidate_id
JOIN jobs j ON j.id = a.job_id
WHERE c.email LIKE 'demo-candidate-%@democandidates.test';
-- Should return ~35+ applications

-- Verify company ownership is correct
SELECT DISTINCT a.company_id as app_company, c.company_id as cand_company, j.company_id as job_company
FROM applications a
JOIN candidates c ON c.id = a.candidate_id
JOIN jobs j ON j.id = a.job_id
WHERE c.email LIKE 'demo-candidate-%@democandidates.test';
-- All three company_id columns should match
```

---

## 10. Test Idempotency (Run Twice)

```powershell
# Run the seed script again
node db/seed-production-demo.ts
```

**Expected output:**
```
⚠️  Existing demo data detected:
   - Found 5 demo job(s)
   - Found 35 demo candidate(s)
   This script is idempotent and will skip existing records.

...

Creating 5 demo jobs...
  ⊘ Skipped (exists): Junior Full Stack Developer
  ⊘ Skipped (exists): Machine Learning Engineer
  ⊘ Skipped (exists): Backend Software Engineer
  ⊘ Skipped (exists): Frontend Developer
  ⊘ Skipped (exists): Data Analyst

Creating 35 demo candidates with PDF resumes...
  ⊘ Skipped (exists): Sarah Johnson
  ⊘ Skipped (exists): Michael Chen
  ...

Creating applications...
  ⊘ Skipped: ... existing applications

✓ Transaction committed successfully
...
✓ Production demo data seeded successfully!
```

**Verify in database:**
```sql
-- Record counts should be unchanged
SELECT COUNT(*) FROM jobs WHERE description LIKE '%demo-seed-v1%';
-- Still 5

SELECT COUNT(*) FROM candidates WHERE email LIKE 'demo-candidate-%@democandidates.test';
-- Still 35

SELECT COUNT(*) FROM applications a
JOIN candidates c ON c.id = a.candidate_id
WHERE c.email LIKE 'demo-candidate-%@democandidates.test';
-- Still same count as before
```

---

## 11. Test Resume Ranking Integration

```powershell
# Start the application services
make up

# Test the ranking endpoint (requires curl or similar)
# Replace <JOB_ID> and <TOKEN> with actual values

# Get a job ID from seeded jobs
# Get a recruiter token by logging in

curl http://localhost:3000/api/jobs/<JOB_ID>/ranking \
  -H "Authorization: Bearer <TOKEN>"
```

**Expected:** Ranked list of candidates with scores and resume quotes.

---

## 12. Production Testing (DO NOT RUN WITHOUT AUTHORIZATION)

**⚠️ WARNING: Only run against production with explicit authorization**

```powershell
# Set production database URL (example - use actual URL)
$env:DATABASE_URL = "postgresql://user:pass@production-host/database"

# ALWAYS test with dry-run first
node db/seed-production-demo.ts --dry-run

# Review output carefully
# Verify TARGET_COMPANY_ID is set correctly in the script
# Verify target company exists and has recruiters

# If dry-run looks correct, run with confirmation
node db/seed-production-demo.ts --confirm-production
```

---

## 13. Cleanup (Optional)

To remove demo data from local database:

```sql
-- Delete demo applications
DELETE FROM applications a
USING candidates c
WHERE a.candidate_id = c.id
  AND c.email LIKE 'demo-candidate-%@democandidates.test';

-- Delete demo candidates
DELETE FROM candidates
WHERE email LIKE 'demo-candidate-%@democandidates.test';

-- Delete demo jobs
DELETE FROM jobs
WHERE description LIKE '%demo-seed-v1%';

-- Delete local PDFs
Remove-Item .\resumes-demo\*.pdf
```

---

## Expected Test Results Summary

| Test | Expected Result |
|------|----------------|
| pnpm install | ✅ Dependencies installed, pdf-lib present |
| pnpm run typecheck | ✅ No TypeScript errors |
| pnpm run lint | ✅ No linting errors |
| git diff db/seed.ts | ✅ No changes |
| --help flag | ✅ Usage information displayed |
| Dry run | ✅ No database writes, preview shown |
| Actual run (local) | ✅ 5 jobs, 35 candidates, ~35 applications created |
| PDF generation | ✅ 35 valid PDF files created locally |
| Database records | ✅ All records have correct company_id and foreign keys |
| Second run | ✅ No duplicates, existing records skipped |
| Resume ranking | ✅ Ranking endpoint returns scored results |

---

## Troubleshooting

### "Cannot find module '@cps-template/shared'"

**Solution:**
```powershell
# Build the shared package
pnpm run typecheck
```

### "ECONNREFUSED" or database connection errors

**Solution:**
```powershell
# Ensure database is running
make up

# Verify DATABASE_URL is correct
echo $env:DATABASE_URL
```

### "No company with a recruiter found"

**Solution:**
```powershell
# Run standard seed first
make seed
```

### PDFs not generating

**Solution:**
```powershell
# Verify pdf-lib is installed
Test-Path node_modules\pdf-lib

# If not, reinstall
pnpm install
```

---

## Notes

- **Node 24.x is required** - Script uses modern ES modules features
- **pnpm 12.23.0** - Use the version specified in package.json
- **Transaction safety** - All inserts are wrapped in a transaction
- **Idempotency** - Safe to run multiple times
- **Production safety** - Requires explicit confirmation flag
- **PDF limitation** - PDFs generated locally only, not uploaded to production
