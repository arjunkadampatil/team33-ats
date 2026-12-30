# Deploying your own copy

This guide puts a separate copy of the app on Vercel with its own free Neon
Postgres database. It never touches the team's deployment
(`team33-core.vercel.app`), its Vercel project or its Supabase database.

## How the team deploys (for reference)

- Only `svc-core` (the Next.js app in `services/core`) runs on Vercel. It serves
  the UI and every API route.
- `svc-scheduling` and `svc-notify` are not deployed. Core does not call them in
  production: interviews are read straight from the database, so
  `SCHEDULING_URL` and `NOTIFY_URL` are not needed on Vercel.
- `.github/workflows/deploy.yml` (disabled in this mirror) runs CI, migrates the
  database with `MIGRATION_DATABASE_URL`, then runs `vercel build` and
  `vercel deploy --prebuilt` with the settings in `services/core/vercel.json`.
- Production reads `DATABASE_URL`, `JWT_SECRET`, optionally `GROQ_API_KEY` and
  `GIT_SHA`.

Your copy uses Vercel's Git integration instead of that workflow, so
`services/core/vercel.json` in this repository allows Git deploys from `main`.

## 1. Create the database (Neon)

1. Sign in at https://console.neon.tech and create a project, for example
   `team33-ats`, Postgres 17, the region nearest your Vercel region.
2. On the project dashboard, open **Connect**. Copy two connection strings for
   the `neondb` database:
   - **Pooled** (the host contains `-pooler`): this becomes `DATABASE_URL` on Vercel.
   - **Direct** (turn the "Connection pooling" switch off): use this one for
     migrations and the seed below.

## 2. Migrate and load demo data (from your laptop)

One command creates the schema, the demo company "Rankloop Demo Co.", the two
demo logins and the demo jobs, candidates and applications. It is safe to run
again: it only adds what is missing.

PowerShell:

```powershell
cd team33-ats
pnpm install
$env:MIGRATION_DATABASE_URL = "<Neon direct string>"
$env:DATABASE_URL = $env:MIGRATION_DATABASE_URL
pnpm demo:setup
```

bash:

```bash
cd team33-ats
pnpm install
export MIGRATION_DATABASE_URL="<Neon direct string>"
export DATABASE_URL="$MIGRATION_DATABASE_URL"
pnpm demo:setup
```

It ends with: `Done. Sign in as recruiter@cpsproject.test or
candidate@cpsproject.test, password password123.`

When a later commit adds a migration, run `pnpm migrate` the same way before
or right after that deploy.

## 3. Create the Vercel project

1. https://vercel.com/new, import `arjunkadampatil/team33-ats`.
2. Project name: `team33-ats-arjunkadam`.
3. Framework preset: **Next.js**.
4. Root directory: `services/core`. Keep "Include files outside the root
   directory" on (the default); the build needs `packages/shared`.
5. Build and install commands: leave the overrides off. `vercel.json` sets
   install to `pnpm install --frozen-lockfile` and build to
   `pnpm --dir ../.. exec tsc -b && next build`.
6. Settings → General → Node.js version: **24.x**.
7. Environment variables (Production, and Preview if you want previews):

| Name | Value | Where it comes from |
|---|---|---|
| `DATABASE_URL` | Neon **pooled** string | Neon → Connect, pooling on |
| `JWT_SECRET` | 64 random hex characters | `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `GROQ_API_KEY` | optional | https://console.groq.com/keys. Without it, ranking uses TF-IDF cosine and the UI says so |
| `GIT_SHA` | optional | Any version label; `/healthz` reports it |

8. Deploy.

## 4. Check it

- `https://team33-ats-arjunkadam.vercel.app/healthz` returns 200 with `"db":"ok"`
  (the exact shape is in `docs/ARCHITECTURE.md`).
- The landing page's **Try as recruiter** fills
  `recruiter@cpsproject.test` / `password123` and opens the dashboard.
- **Try as candidate** opens My applications with two applications.
- A job's **AI shortlist** tab shows "Cosine match" without a Groq key, or
  "LLM + verified quote" with one.
