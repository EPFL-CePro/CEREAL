NODE_VERSION := $(shell cat .nvmrc)
export NODE_VERSION

.PHONY: env up all test lint typecheck migration migration-draft db-sync seed db-reset

# Prisma commands run inside the dev app container (MYSQL_HOST=cereal-app-db only resolves on the Docker network),
# as MySQL root: `migrate dev` needs to create a shadow database, and the triggers need privileges the app user lacks.
PRISMA = docker compose exec -it cereal-app \
	sh -c 'MYSQL_USER=root MYSQL_PASSWORD="$$MYSQL_ROOT_PASSWORD" pnpm prisma "$$@"' prisma

# One-off command in a fresh app container, without starting the database
RUN = docker compose run --rm --no-deps cereal-app

env:
	cp /keybase/team/cepro_cereal/secrets-dev.env .env

up:
	docker compose up --build

lint:
	$(RUN) pnpm lint

typecheck:
	$(RUN) pnpm typecheck

# Type check, lint, then the tests once (`vitest run`: plain `vitest` would stay in watch mode)
test:
	$(RUN) sh -c "pnpm typecheck && pnpm lint && pnpm vitest run"

all: env up

# After editing prisma/schema.prisma: creates the migration, applies it to the dev DB and regenerates the client
# Usage: make migration name=add_my_table
migration:
	@test -n "$(name)" || { echo "Usage: make migration name=add_my_table"; exit 1; }
	$(PRISMA) migrate dev --name $(name)
	$(PRISMA) generate

# Same, but only creates the migration file without applying it, to edit it by hand (e.g. to add triggers).
# Then run `make migration name=<same name>` to apply it.
migration-draft:
	@test -n "$(name)" || { echo "Usage: make migration-draft name=add_my_table"; exit 1; }
	$(PRISMA) migrate dev --create-only --name $(name)

# After a `git pull`: applies the migrations of the others to the dev DB and regenerates the client
db-sync:
	$(PRISMA) migrate deploy
	$(PRISMA) generate

# Fills the DB with the reference data (prisma/seed/).
seed:
	$(PRISMA) db seed

# Drops the dev DB, reapplies every migration, then seeds it.
db-reset:
	$(PRISMA) migrate reset --force
	$(PRISMA) db seed
	$(PRISMA) generate
