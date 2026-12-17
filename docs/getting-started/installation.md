# TelemetryFlow Uptime — Getting Started

> 📚 **[Documentation Home](../README.md)** · [Configuration](./configuration.md) · [Docker Setup](./docker-setup.md) · [Operations](../operations/runbook.md)

This guide takes you from a clean checkout to a running TelemetryFlow Uptime stack.
There are two paths: **Docker** (fastest) and **local development**.

## Prerequisites

| Tool            | Version                                  |
| --------------- | ---------------------------------------- |
| Docker + Compose| recent (Compose v2)                      |
| Node.js         | **22+** (`>=22.23.4 <23` or `>=24.22.1`) |
| pnpm            | **10** (root); frontend uses pnpm 9      |

The stack provisions: PostgreSQL 18, ClickHouse 26.x, Redis 8, a cache Valkey 9, a
dedicated queue Valkey 9 (BullMQ), the NestJS backend and the Vue 3 frontend.

## 1. Clone & configure

```bash
git clone https://github.com/telemetryflow/telemetryflow-uptime.git
cd telemetryflow-uptime

cp .env.example .env
node scripts/generate-secrets.js --env >> .env
```

Then edit `.env`:

- Set **`SEED_DEFAULT_PASSWORD`** (≥ 12 chars) — required, or the default-users seed
  is skipped. There are **no** hardcoded default passwords.
- Replace every `CHANGE_ME_*` database password.
- Review hosts/ports and `CORS_ORIGIN` / `SWAGGER_ENABLED` for your environment.

See the full [Configuration Reference](./configuration.md).

## 2a. Run with Docker (recommended)

```bash
# Full application stack
docker compose --profile core up -d

# + optional management UI (Portainer)
docker compose --profile core --profile tools up -d

docker compose --profile core ps        # verify health
```

| Surface        | URL                               |
| -------------- | --------------------------------- |
| Frontend       | <http://localhost:8080>           |
| Backend API    | <http://localhost:3000/api/v2>    |
| Swagger UI     | <http://localhost:3000/api>       |
| Health         | <http://localhost:3000/health>    |

The frontend opens on the **Uptime** page by default. See [Docker Setup](./docker-setup.md)
for profiles, volumes and the production checklist.

## 2b. Run locally (development)

```bash
pnpm install

# Start infra only (DBs + cache + queue) via Docker, app via pnpm:
docker compose --profile core up -d postgres clickhouse redis valkey queue-valkey

make dev            # backend + frontend dev servers (Turborepo)
# or individually
make dev-backend    # backend on :3000
make dev-frontend   # frontend on :3100
```

> Prefer `make` targets in CI/dev (`make help` lists them). Underlying `pnpm`
> scripts (`pnpm dev`, `pnpm build`, `pnpm test`) also work.

## 3. Initialize the database

```bash
make db-migrate     # PostgreSQL + ClickHouse migrations
make db-seed        # IAM, tenancy and catalog data (needs SEED_DEFAULT_PASSWORD)
# or full reset:
make db-fresh       # drop + migrate + seed
```

## 4. Log in

The seed creates one user per RBAC tier — all share `SEED_DEFAULT_PASSWORD`:

| Tier | Email                                           |
| ---- | ----------------------------------------------- |
| 1    | `superadmin.telemetryflow@telemetryflow.id`     |
| 2    | `administrator.telemetryflow@telemetryflow.id`  |
| 3    | `developer.telemetryflow@telemetryflow.id`      |
| 4    | `viewer.telemetryflow@telemetryflow.id`         |
| 5    | `demo.telemetryflow@telemetryflow.id`           |

Rotate these per environment; see [5-Tier RBAC](../security/README.md#5-tier-rbac-system).

## 5. Mock mode (no backend)

For UI exploration without any backend/databases:

```bash
# set in .env (frontend)
TELEMETRYFLOW_USE_MOCK=true
make dev-frontend
```

## Next steps

- [Architecture](../architecture/overview.md) — how it fits together
- [Modules Overview](../modules/README.md) — what each backend module does
- [Operations Runbook](../operations/runbook.md) — TLS, backups, upgrades
- [Troubleshooting](../operations/troubleshooting.md) — if something won't start

---

> ⚠️ Secrets are fail-closed: the backend refuses to boot with any placeholder
> (`CHANGE_ME_*`) secret still in place. Run `generate-secrets.js` first.
