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
