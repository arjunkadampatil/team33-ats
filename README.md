# Team33 ATS

Team33 ATS: multi-tenant applicant tracking system, built as a 4-person team project in the Creative Problem Solving (CPS) course, Sitare University, 2026.

Recruiters post jobs, candidates sign up and apply with a PDF resume, and recruiters move applications through stages, add notes, schedule interviews and see the top applicants ranked against the job. Each company sees only its own data. The system runs as three Node services (`svc-core`, `svc-scheduling` and `svc-notify`) on one Postgres database, built with Next.js, TypeScript and raw `pg`.

**Live app:** https://team33-core.vercel.app (the recruiter and candidate demo logins are under [How to use](#how-to-use) below)

## Team & credits

- **Anand Singh:** [github.com/terminal-wizard](https://github.com/terminal-wizard) (M3 lead). [Demo video](https://www.youtube.com/watch?v=YZqbN3xIYwI)
- **Bhagwati:** [github.com/Bhagwati23](https://github.com/Bhagwati23). [Demo video](https://www.loom.com/share/8734799639394f82965bed5a4c0a1461)
- **Maneesh Sakhwar:** [github.com/manish404debug](https://github.com/manish404debug) (M3 lead). [Demo video](https://youtu.be/2-s0zojkb7g)
- **Arjun Kadam:** [github.com/arjunkadampatil](https://github.com/arjunkadampatil) (M3 lead). [Demo video](https://www.loom.com/share/dced7f9ecb04402b90e947a948d32b14)
- **Team pitch:** [3-minute video](https://www.loom.com/share/4545959ea5654d578c5a2cb529651aae)

The starting codebase (`cps-template`), the milestone briefs and the visible test suite came from the course staff, and the team built on them over the semester. This repository is a mirror of the team's course repository with its full commit history: every commit keeps its original author. PR numbers below refer to pull requests in the original course repository, which is private.

## My contributions

*Arjun Kadam.* During the course I made 48 of the 148 commits on `main`, more than any other author: 37 changes and 11 merges, adding 2,107 lines and removing 141. I opened 24 pull requests, of which 23 were merged, and reviewed 18 of my teammates' pull requests.

UI redesign (Dec 2026–Jan 2027) by Arjun Kadam.

- **Rankloop redesign (after the course, in this mirror only).** A frontend and UX upgrade that keeps every API contract, tenancy check and course test. Details in [Rankloop UI redesign](#rankloop-ui-redesign) below.

- **Resume ranking (Milestone 3, Task 5).**
  - Wrote `src/ranking.ts`, which ranks a job's applicants by TF-IDF cosine similarity between the job and each resume. It needs no network or model. Each result comes with a sentence quoted exactly from the resume and the job's words the resume shares. Sentences that try to instruct the ranker are ignored (PR #85).
  - Added `GET /api/jobs/:id/ranking`. It validates `limit`, returns 404 for another company's job and 401 without a token. Unit and API tests cover it (PR #85).
  - Built the top-applicants panel on the job page (PR #86), and changed it to fetch the ranking in one request (PR #89).
  - Made the Groq API key handling safe in the LLM ranking module, which falls back to my cosine ranking. The key is trimmed, a key with a character a header cannot hold is rejected without quoting it, and bearer tokens are hidden in error logs (PR #95).
- **Candidate search fix (M3-R3).** The search route built its SQL by pasting the search text into an `ILIKE` pattern. I replaced that with a parameterised `strpos` match, so quotes, SQL-like text and `%` are searched as plain text. Tests cover apostrophes, `' OR '1'='1`, wildcards and company isolation (PR #74). I also built the candidates list and search page (PR #60).
- **Production deploy pipeline (Task 6).**
  - Wrote the deploy workflow, which runs on every push to `main`. The full CI suite must pass first. Database migrations run in the deploy job before the new code goes out, and the build is deployed to Vercel as a prebuilt output.
  - After each deploy, the workflow checks `/healthz` on the production domain until it returns 200.
  - Moved the stack to Postgres 17 on Supabase (PR #42), and fixed the migrate step to build the shared package first (PR #43).
- **Production data workflows.**
  - A hand-started workflow seeds the production database (PR #62). It must be confirmed by typing a phrase, refuses to run on a database that already has users, and finishes by checking that a seeded login works.
  - A second workflow loads the demo data (PR #97). It previews by default (a dry run), only adds rows, and shares the deploy queue so it never runs during a deploy.
- **Features and API.**
  - Feature flags that change without a redeploy, through a table and a public `GET /flags` route (M2-R5, PR #26).
  - The candidate tags API: add, list and remove a candidate's tags. Adding a tag twice, even at the same moment, never duplicates it, and input is validated. Another company's candidate gets 404. 13 tests (PR #12).
  - Job filtering and `include=candidate` for the applications API (PR #58), and the page that groups one job's applications by stage (PR #61).
- **CI and configuration.** Moved the secret-scan job to the small runner for pull requests (PR #87, a follow-up to the M3-R4 history scan). Made `.env.example` list every variable the app reads, with a test that keeps it complete (PR #39).
- **Reviews.** I reviewed and approved teammates' fixes, including the tenant data-leak fix on `GET /api/candidates/:id` (M3-R2, PR #75), the gitleaks history scan (M3-R4, PR #76), the LLM ranking (PR #88) and candidate sign-up with resume upload (PR #94). I also commented on the interview-slot overbooking fix (M3-R1, PR #84).

## Rankloop UI redesign

After the course I redesigned the UI of this mirror as **Rankloop**, a made-up product name (not a real company). The team's live deployment and course repository are untouched.

| Before | After |
|---|---|
| ![Before: job board](docs/redesign/before/job-board-desktop.png) | ![After: job board](docs/redesign/after/job-board-desktop-light.png) |
| ![Before: careers](docs/redesign/before/careers-desktop.png) | ![After: careers](docs/redesign/after/careers-desktop-light.png) |
| (no dashboard before the redesign) | ![After: dashboard, dark](docs/redesign/after/dashboard-desktop-dark.png) |

Every page, both themes, desktop and 360 px: [docs/redesign/](docs/redesign/).

- **Design system.** Indigo and cyan on slate, light and dark themes chosen per token (all text pairs pass WCAG AA), self-hosted Inter, spacing, radius and shadow tokens, and a component set: buttons, inputs, select, badges, initials avatars, cards, table, tabs, modal and drawer on native `<dialog>`, toasts, skeletons, empty states with inline SVG illustrations and tooltips. Visible focus rings everywhere. See [docs/DESIGN-SYSTEM.md](docs/DESIGN-SYSTEM.md) and `/design`.
- **Public pages.** A landing page that explains the ranking (TF-IDF cosine, then an optional LLM whose quoted sentence is checked against the resume) with **Try as recruiter** and **Try as candidate** buttons that fill the demo accounts. A careers page with search and team, location and type filters, and a job page with a drag-and-drop PDF upload that checks the 5 MB limit, shows upload progress and ends on a success screen.
- **Recruiter app.** A sidebar shell with the company name, a top-bar candidate search and an account menu, collapsing to a drawer on phones. A dashboard with open jobs, applicants, interviews and hires, applications per week and a stage funnel, all computed from the existing API. A Kanban board per job (drag a card to change its stage, or use its stage menu), and the AI shortlist with a 0–1 score bar, the quoted resume sentence and matched keywords as chips. A candidates table with a sticky header, search, tags and paging, and a side drawer with the profile, resume, applications and tag editing.
- **Candidate app.** My applications, with a stage timeline for each application.
- **Small additive API changes, each with tests.** `GET /auth/me` (the signed-in user and company, for the shell), `GET /candidate/applications` (a candidate's own applications) and a `candidate_id` filter on `GET /api/applications`.
- **Quality.** Lighthouse mobile on the production build: landing 97 performance / 100 accessibility, careers 99 / 100, dashboard 100 / 100, layout shift 0 on all three. A Playwright smoke test opens every page in both themes at desktop and 360 px and fails on console errors or sideways scrolling; it runs in CI.
- **Run your own copy.** `pnpm demo:setup` migrates any Postgres and loads the demo company, logins and data in one command. [docs/DEPLOY-OWN-COPY.md](docs/DEPLOY-OWN-COPY.md) walks through Vercel and Neon.

Known limits: there is no stage history table, so the candidate timeline shows progress up to the current stage with the applied and last-updated dates. Jobs have no team, location or type columns, so the careers filters read `Location:` and `Employment Type:` lines from the description and guess the team from the title. There is no scheduling calendar, because interview slots live in `svc-scheduling`, which is not deployed and has no route in core.

---

*The original course README follows, unchanged.*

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
