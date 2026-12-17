# TelemetryFlow Uptime — Operations Runbook

> 📚 **[Documentation Home](../README.md)** · [Docker Setup](../getting-started/docker-setup.md) · [Configuration](../getting-started/configuration.md) · [Troubleshooting](./troubleshooting.md)

Day-2 operations for a Docker Compose deployment: lifecycle, TLS, backups,
upgrades and health. For the full service/volume reference see
[Docker Setup](../getting-started/docker-setup.md); this page is the operator's quick runbook.

## Compose lifecycle

```bash
docker compose --profile core up -d          # start full stack
docker compose --profile core ps             # status + health
docker compose --profile core logs -f backend
docker compose --profile core restart backend
docker compose --profile core down           # stop (keep volumes)
docker compose --profile core --profile tools up -d   # + Portainer
```

Services in the `core` profile: `postgres`, `clickhouse`, `redis`, `valkey`
(L2 cache), `queue-valkey` (BullMQ), `backend`, `frontend`. `tools` adds
`portainer`.

```mermaid
flowchart TD
  FE[frontend :8080] -->|/api/v2| BE[backend :3000]
  BE --> PG[(postgres :5432)]
  BE --> CH[(clickhouse :8123/:9000)]
  BE --> RD[(redis :6379)]
  BE --> VK[(valkey :6380 — L2)]
  BE --> QV[(queue-valkey :6381 — BullMQ)]
  BE -->|active probes| EXT[(monitored endpoints)]
```

## TLS / HTTPS (Certbot, Cloudflare DNS-01)

The repo ships a Cloudflare DNS-01 credential template for issuing certificates:

```bash
cp config/certbot/cloudflare.ini.example config/certbot/cloudflare.ini
# edit: dns_cloudflare_api_token = <token with Zone:DNS:Edit>
chmod 600 config/certbot/cloudflare.ini
```

- `config/certbot/cloudflare.ini` is **gitignored** — the real token is never
  committed. Rotate the token if it is ever exposed.
- DNS-01 lets you issue certificates (including wildcards for status-page custom
  domains) without exposing port 80.
- Terminate TLS at Nginx (`config/nginx/`) or an upstream load balancer / ingress.
  Set `CORS_ORIGIN` and the public `APP_URL` to your HTTPS origin, and enable HSTS
  at the edge.

## Nginx (frontend)

The frontend image serves the built SPA through Nginx (`config/nginx/`), injecting
runtime config via [`config/docker-entrypoint-viz.sh`](../../config/docker-entrypoint-viz.sh)
from `TELEMETRYFLOW_*` env at container start — so one image works across
environments without rebuilds. Security headers (CSP, HSTS, `X-Content-Type-Options`,
etc.) are applied at the server and per-location level.

## Backups & restore

Persistent data lives in bind mounts under `VOLUMES_BASE_PATH`
(`DATA_POSTGRESQL`, `DATA_CLICKHOUSE`, `DATA_REDIS`, `DATA_VALKEY`,
`DATA_QUEUE_VALKEY`). Logical backups:

```bash
# PostgreSQL
docker compose exec postgres pg_dump -U postgres telemetryflow_db > backup.sql
docker compose exec -T postgres psql -U postgres telemetryflow_db < backup.sql

# ClickHouse (per table, e.g. uptime check results)
docker compose exec clickhouse clickhouse-client --query \
  "SELECT * FROM telemetryflow_db.uptime_check_results FORMAT Native" > checks.native
```

See [Docker Setup → Volume Management](../getting-started/docker-setup.md#volume-management) for the
full backup/restore reference. Redis/Valkey hold cache + transient queue state and
generally do **not** need backup (the queue is durable enough for retries, not a
system of record).

## Upgrades

```bash
# pin a new version
sed -i 's/^VERSION=.*/VERSION=2.6.1/' .env      # or edit by hand
docker compose --profile core pull
docker compose --profile core up -d
make db-migrate                                  # apply any new migrations
```

Images are versioned: `telemetryflow/telemetryflow-uptime:<version>` (backend) and
`telemetryflow/telemetryflow-uptime-viz:<version>` (frontend). Migrations are
forward-only; take a PostgreSQL backup before upgrading.

## Health & monitoring

| Check            | Endpoint / command                               |
| ---------------- | ------------------------------------------------ |
| Backend liveness | `GET /health`                                    |
| Backend metrics  | `GET /metrics`                                    |
| Version          | `GET /version`                                    |
| Queue admin      | `GET /admin/queues` (platform-admin only)        |
| Container health | `docker compose --profile core ps`               |

The backend self-reports via the OpenTelemetry SDK + Winston (self-telemetry only;
no external OTLP ingest). `LOG_SKIP_PATHS` keeps health/metrics probes out of logs.

## Scheduler & queues

- The uptime check scheduler runs on cadence (`UPTIME_CHECKER_INTERVAL_MS`,
  per-monitor overrides).
- The alert scheduler (`ALERT_SCHEDULER_ENABLED`) and notification delivery run on
  the dedicated **queue-valkey** (BullMQ, `noeviction`), with per-queue concurrency
  (`QUEUE_ALERTS_CONCURRENCY`, `QUEUE_NOTIFICATIONS_CONCURRENCY`, …), retries
  (`QUEUE_MAX_ATTEMPTS`, `QUEUE_BACKOFF_DELAY`) and an optional DLQ
  (`QUEUE_DLQ_ENABLED`).

## Production checklist (summary)

- [ ] All `CHANGE_ME_*` secrets replaced; `generate-secrets.js` run.
- [ ] `SEED_DEFAULT_PASSWORD` set and rotated per environment.
- [ ] `NODE_ENV=production`, `SWAGGER_ENABLED=false`, `CORS_ORIGIN` locked down.
- [ ] TLS terminated (Certbot/Nginx or ingress); HSTS on.
- [ ] `TRUST_PROXY` set correctly behind a proxy/LB.
- [ ] Backups scheduled for PostgreSQL + ClickHouse.
- [ ] `config/certbot/cloudflare.ini` present (chmod 600) and gitignored.

See the full list in [Docker Setup → Production Deployment Checklist](../getting-started/docker-setup.md#production-deployment-checklist).
