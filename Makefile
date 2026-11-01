.PHONY: up down migrate seed test boundaries backup restore

up:
	docker compose up -d --build --wait --wait-timeout 120

down:
	docker compose down -v

# The runner (db/migrate.ts) reads MIGRATION_DATABASE_URL, falling back to
# DATABASE_URL when unset.
migrate:
	docker compose exec -T core pnpm run migrate

seed:
	docker compose exec -T core pnpm run seed

test:
	pnpm test

boundaries:
	pnpm exec depcruise --config .dependency-cruiser.js src

# Dumps and restores run inside the compose db container, so no Postgres client
# is needed on the host. --clean --if-exists makes a dump safe to restore over a
# damaged database, and the restore runs as one transaction: it either finishes
# or changes nothing.
backup:
	@mkdir -p backups
	@f="backups/$$(date -u +%Y-%m-%dT%H:%M:%SZ).sql"; \
	if docker compose exec -T db pg_dump -U postgres -d ats --clean --if-exists --no-owner > "$$f"; then \
		echo "backup written to $$f"; \
	else \
		rm -f "$$f"; echo "backup failed" >&2; exit 1; \
	fi

restore:
	@test -n "$(FILE)" || { echo "usage: make restore FILE=backups/<timestamp>.sql" >&2; exit 1; }
	@test -f "$(FILE)" || { echo "restore: file not found: $(FILE)" >&2; exit 1; }
	@docker compose exec -T db psql -U postgres -d ats -v ON_ERROR_STOP=1 --single-transaction < "$(FILE)" > /dev/null
	@echo "restored from $(FILE)"
