## Team
- (Lead 1) Anand Singh : https://github.com/terminal-wizard (M3 lead)
- (Lead 2) Bhagwati : https://github.com/Bhagwati23
- (Lead 3) Maneesh Sakhwar : https://github.com/manish404debug (M3 lead)
- (Lead 4) Arjun Kadam : https://github.com/arjunkadampatil (M3 lead)

## Demo
- App: https://team33-core.vercel.app
- Team pitch (3 min max): https://www.loom.com/share/4545959ea5654d578c5a2cb529651aae
- Anand Singh (90 s max): https://www.youtube.com/watch?v=YZqbN3xIYwI
- Bhagwati (90 s max): https://www.loom.com/share/8734799639394f82965bed5a4c0a1461
- Maneesh Sakhwar (90 s max): https://youtu.be/2-s0zojkb7g
- Arjun Kadam (90 s max): https://www.loom.com/share/dced7f9ecb04402b90e947a948d32b14

# cps-template

A multi-tenant applicant tracking system: three Node services (`svc-core`,
`svc-scheduling`, `svc-notify`) sharing one Postgres database, built with
Next.js, TypeScript, and raw `pg` (no ORM). See `docs/ARCHITECTURE.md` for
how the pieces fit together and what you may not change.

## Quickstart

```bash
pnpm install
cp .env.example .env
make up        # start Postgres + all services, block until healthy
make migrate   # apply migrations
make seed      # load deterministic seed data
make test      # run the visible test suite
```

Ports 3000, 3002, 3003 and 5432 must be free on your machine. A Postgres you
already run on 5432 stops `make up`.

`make down` stops everything and removes volumes. `make boundaries` runs the
module-boundary check. Nothing Postgres-related needs to be installed on your
host. Every database command runs through the compose `db` container.

## Where things are documented

- `docs/PROJECT-BRIEF.md` describes the app and how your team works. Start there.
- `docs/MILESTONE-1-BRIEF.md` lists the tasks for Milestone 1.
- `docs/ARCHITECTURE.md` explains how the three services and the database fit
  together, lists the HTTP endpoints, and says what you must not change.
- `CLAUDE.md` is empty. Fill it in as you learn the codebase.

## How to use

The production application is live at: **https://team33-core.vercel.app**

### Demo logins (production)

| Role | Email | Password |
|---|---|---|
| Recruiter | `recruiter@cpsproject.test` | `password123` |
| Candidate | `candidate@cpsproject.test` | `password123` |

The recruiter lands on the Jobs page. The candidate lands on the Open Positions page.

### For Recruiters

**Recruiter Workflow:**

1. Navigate to https://team33-core.vercel.app/login
2. Log in with your recruiter credentials
3. View available job postings
4. Select a job to view its applicants
5. Review the AI-ranked list of candidates:
   - Candidates are ranked by how well their resume matches the job description
   - Each candidate shows a relevance score (0-1)
   - A quote from their resume explains why they match
   - Rankings use LLM-based analysis (with cosine similarity fallback)
6. Strong matches appear at the top automatically
7. New applications appear in the ranking as they're submitted

**Local Development Accounts:**

After running `make seed`, you can use:
- `admin@northwind.test` / `password123`
- `recruiter1@northwind.test` / `password123` (or recruiter2-5)
- `admin@acme.test` / `password123`
- `recruiter1@acme.test` / `password123` (or recruiter2-5)

### For Candidates

**Candidates can apply in two ways:**

#### Option 1: Public Application (No Account Required)

Apply directly to jobs without creating an account:

1. Navigate to https://team33-core.vercel.app
2. Browse available job postings on the public Careers page
3. Select a job you want to apply for
4. Submit your application with:
   - Your name
   - Your email address
   - Your resume as a PDF (maximum 5 MB)
5. Your application is submitted immediately
6. Recruiters will see your application ranked against other candidates based on how well your resume matches the job

#### Option 2: Create a Candidate Account (Optional)

Candidates can optionally sign up for an account, or sign in with the demo candidate login above:

1. Navigate to https://team33-core.vercel.app/signup
2. Sign up with your name, email, and password to create a candidate account (the password needs at least 6 characters)

**Note:** Candidate signup and public job applications are separate workflows. Creating a candidate account does not automatically link to applications submitted through the public application form.

**Resume Handling:**

- **PDF uploads:** Upload PDF resumes (maximum 5 MB) through the application form
- **Text extraction:** The application automatically extracts text from your PDF for matching and ranking
- **Ranking:** Your resume text is analyzed by AI (LLM) or cosine similarity to rank you against other candidates
- **Storage:** Resume text is stored in the database for ranking; the original PDF file is not persistently stored (only the filename is recorded in `resume_uri`)

**Note:** Candidate accounts are separate from recruiter accounts. Creating a candidate account does not give you recruiter access.

### Production Demo Data

To populate the production database with realistic demo data, see `db/seed-production-demo.ts`. This script creates:
- 5 realistic job postings across different roles
- 35 diverse candidate profiles with varying skill levels
- Applications linking candidates to relevant jobs
- Resume text for AI-powered ranking

**Resume Handling:**
- 35 candidate profiles are created with realistic resume text stored in the database
- PDF resumes are generated locally in `./resumes-demo/` for reference and documentation purposes only
- Generated PDFs are **not** uploaded to the application or stored in the production database
- Only the resume text is stored and used by the ranking system
- The application's PDF upload feature (5 MB limit) is separate from the demo seeding process

**Safety:** The script is insert-only, idempotent, and requires explicit `--confirm-production` flag.
