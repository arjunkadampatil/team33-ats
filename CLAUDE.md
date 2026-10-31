# CLAUDE.md

Multi-tenant applicant tracking system (course project, team-33). Three Next.js services (TypeScript, raw `pg`, no ORM) share one Postgres. Read `docs/PROJECT-BRIEF.md`, `docs/MILESTONE-1-BRIEF.md` and `docs/ARCHITECTURE.md` before changing anything.

## How to run

Needs Docker, Node 24 and pnpm. Ports 3000, 3002, 3003 and 5432 must be free.

```
pnpm install
cp .env.example .env
make up        # build image, start db + core + scheduling + notify, wait for /healthz
make migrate   # runs db/migrate.ts inside the core container
make seed      # deterministic seed data (truncate, then insert)
make down      # stop and delete containers and volumes
```

The clean-state check the grader uses: `make down && make up && make migrate && make seed && make test`.

Compose reads `.env` for `JWT_SECRET`, `SCHEDULING_URL` and `NOTIFY_URL` and passes them to core. If they are missing from `.env`, compose passes an empty string, not an unset variable. Inside the containers the other services are reached as `http://scheduling:3002` and `http://notify:3003`, never `localhost`.

Seed logins: `admin@northwind.test` and `admin@acme.test`, password `password123`. Companies are `Northwind Talent` and `Acme Hiring`.

On Windows there is no `make`. Run the recipes in `Makefile` by hand, or use WSL or Git Bash with make installed.

## Test command

`make test` (same as `pnpm test`, which runs `vitest run` and writes `junit.xml`). The visible tests in `tests/` are Supertest calls against the live compose stack, so run `make up migrate seed` first. Files run one at a time because they share one database.

Also run before pushing: `pnpm lint`, `pnpm typecheck`. CI runs lint, typecheck, `make up`, `make migrate`, `make seed`, `pnpm test`.

## Directory map

- `services/core/` svc-core, port 3000. The only service outside callers use. Routes in `app/**/route.ts`. `proxy.ts` verifies the JWT for `/api/*` and sets `x-auth-sub`, `x-auth-company-id`, `x-auth-role`.
- `services/scheduling/` svc-scheduling, port 3002. Slots and interview bookings. Internal, no auth.
- `services/notify/` svc-notify, port 3003. Delivery log (`notify_deliveries`). Internal, no auth.
- `packages/shared/` config loading, pg pool, password hashing, JWT, candidate tag helpers (`src/tags.ts`). Services import its compiled `dist/`, so run `tsc -b` after changing it.
- `src/lib/internal-http.ts` fetch wrapper core uses to call scheduling and notify. `src/modules/` is empty for now (module boundaries come in a later milestone).
- `migrations/` paired `<UTC timestamp>_<name>.up.sql` and `.down.sql`. `db/migrate.ts` and `db/seed.ts` are the runners.
- `tests/` visible test suite. `load/` k6 scripts. `backups/` for `make backup` output (not implemented yet).
- `deployment.yml` team-maintained, schema fixed.

## Conventions

- Every error body is `{ "error": { "code", "message" } }` with code one of `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `VALIDATION`, `CONFLICT`, `INTERNAL`.
- Paginated lists take `?limit=&offset=` (default 50, max 200).
- Authorisation is in application code: every query on a tenant table filters on the caller's `company_id` from `x-auth-company-id`. Row Level Security stays off.
- Imports inside `services/core` use the real `.ts` extension, never a `.js` specifier.
- New migration: name it after the current UTC time as a pair of `.up.sql` and `.down.sql` files. Never edit an applied migration.
- Raw SQL with `$1` parameters through the shared `pool`.
- Git: one branch and one pull request per issue, "Closes #N" in the description. No direct pushes or force-pushes to `main`. Merge commits only. Commit email must be linked to the author's GitHub account. Commit messages: imperative subject line, body explains why.
- Commits must not carry a `Co-Authored-By` trailer or any generated-by line. `.claude/settings.json` turns the automatic attribution off for everyone, so keep it committed. Read every commit before pushing: `git log origin/main..HEAD` for the messages and `git diff origin/main` for the code. The lead reads the Commits tab of a pull request before approving it.
- Bug fixes: first commit is a test that fails in CI for the right reason, second commit is the fix that makes it pass. Do not rewrite history afterwards. Fill in every section of the PR template.

## Do not touch

The grader depends on these. Changing one scores zero on everything that relies on it.

- Makefile target names and behaviour; the recipes of `up`, `down`, `migrate`, `seed`, `test` stay exactly as shipped.
- `docker-compose.yml` must not use `privileged`, `cap_add`, `devices`, `security_opt`, host `pid`/`ipc`/`network_mode`, the Docker socket, or bind mounts outside the repo. Keep the `OTEL_EXPORTER_OTLP_*` lines in compose and out of `.env.example`.
- `GET /healthz` response shape; port convention (core 3000 in the container and `$PORT` on the host, scheduling 3002, notify 3003).
- Seed fixtures: two companies, the two admin logins, `password123`, 20 jobs with headcount 1, `Priya Raman` at Northwind, `users.password_hash`.
- `junit.xml` at the repo root, and existing test names and order (the grader tracks them by id).
- `deployment.yml` keys, nesting and the `^team-\d{2}$` team name.
- No host Postgres client. Database commands run through `docker compose exec`.
- Never put real secrets in any commit. Never read or print `.env`.
- Milestone 1 scope: fix only what a report asks for. Do not touch module boundaries, feature flags, managed Postgres, observability, performance or security hardening. Note other problems as GitHub issues instead.

## Known issues

- M1-R1 (fixed in #9): login returned 500 on a fresh clone because `.env.example` had no `JWT_SECRET`, so `requireSecret()` in `packages/shared/src/auth.ts` threw `JWT_SECRET is not set`. `.env.example` now carries a local-only value. CI injects its own `JWT_SECRET`, so the regression test reads `.env.example` directly.
- M1-R2 (fixed in #10): `GET /api/applications?include=interviews` returned 500 in Compose. Compose passed an empty `SCHEDULING_URL`, and `src/lib/internal-http.ts` (line 1) only falls back with `??` when the variable is unset, not empty. Compose now defaults `SCHEDULING_URL` to `http://scheduling:3002` and `NOTIFY_URL` to `http://notify:3003`. CI sets both itself, so the regression test reads `docker-compose.yml` directly.
- `src/lib/internal-http.ts` still uses `??`, so an explicitly empty `SCHEDULING_URL` would still break the call. Compose now avoids it, but the code is not hardened.
- Candidate tags: table `candidate_tags` (#11), routes under `services/core/app/api/candidates/[id]/tags/` (#12). Routes use the helpers `addTag`, `listTags`, `removeTag`, `candidateBelongsToCompany` from `packages/shared/src/tags.ts`. A tag is trimmed and at most 30 characters, a repeated add still answers 201, a missing tag on delete answers 204, and a malformed or foreign candidate id answers 404.
- `GET /api/candidates/{id}` does not filter by `company_id`, so it can return another company's candidate. Out of scope for Milestone 1.
- `.env.example` still lists `MATCHING_SERVICE_URL`, which nothing uses yet.
- `make backup` and `make restore` are stubs.
- Passwords are hashed with unsalted MD5 and the pool allows 100 connections. These are for later milestones, leave them alone.
- A fresh clone with only `cp .env.example .env` now passes the whole visible suite from `make down && make up && make migrate && make seed && make test`.
- Windows host gotchas: the host Node may be older than the required 24, which only gives a warning. If `pnpm` fails on its pinned 12.11.2 download, run `$env:npm_config_manage_package_manager_versions='false'` first. That fallback uses an older pnpm that REWRITES `pnpm-lock.yaml`, and the Docker build then fails with `ERR_PNPM_FROZEN_LOCKFILE_WITH_OUTDATED_LOCKFILE`. Run `git checkout -- pnpm-lock.yaml` and never commit lockfile changes you did not mean to make.
