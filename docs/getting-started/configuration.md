# TelemetryFlow Uptime — Configuration Reference

> 📚 **[Documentation Home](../README.md)** · [Getting Started](./installation.md) · [Operations](../operations/runbook.md)

All configuration is supplied through environment variables. Copy
[`.env.example`](../../.env.example) to `.env` (gitignored) and adjust. Secrets are
**fail-closed** — the backend refuses to boot with a missing or placeholder
secret, so generate real values before first run:

```bash
cp .env.example .env
node scripts/generate-secrets.js --env >> .env   # fills JWT/SESSION/ENCRYPTION/… keys
# then set SEED_DEFAULT_PASSWORD and review hosts/ports
```

> **Never commit `.env` or real secrets.** Only `.env.example` (placeholders) is
> tracked. All `CHANGE_ME_*` values must be replaced.

---

## Application

| Variable          | Default                  | Purpose                                             |
| ----------------- | ------------------------ | --------------------------------------------------- |
| `APP_NAME`        | `TelemetryFlow Uptime`   | Service display name                                |
| `NODE_ENV`        | `development`            | `development` \| `production` \| `test`             |
| `PORT`            | `3000`                   | Backend HTTP port                                   |
| `FRONTEND_PORT`   | `3101`                   | Frontend dev-server port                            |
| `APP_URL`         | `http://localhost:3000`  | Canonical backend URL                               |
| `TZ`              | `UTC`                    | Process timezone                                    |
| `TRUST_PROXY`     | _(empty)_                | Trusted proxy hops for correct client IP            |
| `CORS_ORIGIN`     | `*`                      | Allowed CORS origin(s) — **lock down in prod**      |
| `SWAGGER_ENABLED` | `true`                   | Expose Swagger at `/api` (disable in prod)          |
| `MAIN_DOMAIN`     | `telemetryflow.id`       | Primary domain                                      |
| `VERSION`         | `2.6.0`                  | Release/image tag                                   |
| `REGISTRATION_MODE` | `invite`               | `invite` (invite-only) vs open registration         |

## Frontend (build/runtime, `TELEMETRYFLOW_*`)

Frontend variables are prefixed `TELEMETRYFLOW_` and injected at container start
(see [`config/docker-entrypoint-viz.sh`](../../config/docker-entrypoint-viz.sh)).

| Variable                       | Default                  | Purpose                               |
| ------------------------------ | ------------------------ | ------------------------------------- |
| `TELEMETRYFLOW_BASE_URL`       | `/`                      | SPA base path                         |
| `TELEMETRYFLOW_APP_TITLE`      | `TelemetryFlow Uptime`   | Browser/app title                     |
| `TELEMETRYFLOW_APP_CODE`       | `TFO-Uptime`             | Short code                            |
| `TELEMETRYFLOW_USE_MOCK`       | `false`                  | Serve mock data (no backend)          |
| `TELEMETRYFLOW_REFRESH_INTERVAL` | `5000`                 | Global auto-refresh (ms)              |
| `TELEMETRYFLOW_API_URL`        | `http://localhost:3000`  | Backend API base                      |
| `TELEMETRYFLOW_IAM_API_URL`    | `http://localhost:3000`  | IAM/backend base                      |
| `TELEMETRYFLOW_WS_URL`         | `ws://localhost:3000`    | WebSocket base                        |
| `TELEMETRYFLOW_LIMIT_DATA` / `_MAX` | `10000` / `100000`  | Data/row caps                         |

> There is **no** `TELEMETRYFLOW_*` collector URL — this edition has no OTLP
> ingest endpoint.

### Branding / white-label

`TELEMETRYFLOW_BRAND_*`, `TELEMETRYFLOW_LOGO_*`, `TELEMETRYFLOW_COPYRIGHT_*`,
`TELEMETRYFLOW_LINK_*` and `TELEMETRYFLOW_DOMAIN` drive full white-labeling
(brand name, tagline, logos, footer links, status-page domain). See
[`.env.example`](../../.env.example) for the complete list.

## PostgreSQL (relational state)

| Variable            | Default              | Purpose                               |
| ------------------- | -------------------- | ------------------------------------- |
| `POSTGRES_HOST`     | `localhost`          | Host                                  |
| `POSTGRES_PORT`     | `5432`               | Port                                  |
| `POSTGRES_DB`       | `telemetryflow_db`   | Database name                         |
| `POSTGRES_USER` / `POSTGRES_USERNAME` | `postgres` | Role                              |
| `POSTGRES_PASSWORD` | `CHANGE_ME_*`        | **Required** — no default             |
| `DB_*`              | mirror of the above  | TypeORM connection (host/port/db/user/pass) |
| `DATABASE_SSL`      | `false`              | TLS to Postgres                       |
| `DATABASE_POOL_SIZE`| `10`                 | Connection pool size                  |

## ClickHouse (analytics: checks, audit, LLM usage)

| Variable              | Default            | Purpose                        |
| --------------------- | ------------------ | ------------------------------ |
| `CLICKHOUSE_HOST`     | `localhost`        | Host                           |
| `CLICKHOUSE_HTTP_PORT`| `8123`             | HTTP interface                 |
| `CLICKHOUSE_NATIVE_PORT` | `9000`          | Native protocol                |
| `CLICKHOUSE_DB`       | `telemetryflow_db` | Database                       |
| `CLICKHOUSE_USER`     | `default`          | User                           |
| `CLICKHOUSE_PASSWORD` | `CHANGE_ME_*`      | **Required**                   |
| `CH_ASYNC_INSERT` + `CH_ASYNC_*` | `1` / tuned | Async-insert batching          |

## Cache & Queue (Redis 8 + Valkey 9)

This edition uses **Redis 8** for cache/session and a **dedicated Valkey 9**
(`noeviction`) instance for the BullMQ queue; an L2 cache Valkey is also available.

| Variable | Default | Purpose |
| ------------------------ | --------------- | ----------------------------------- |
| `REDIS_HOST` / `REDIS_PORT` | `localhost` / `6379` | Cache/session Redis |
| `REDIS_SESSION_DB` / `REDIS_CACHE_DB` / `REDIS_QUEUE_DB` | `0`/`0`/`1` | Logical DBs |
| `VALKEY_HOST` / `VALKEY_PORT` | `localhost` / `6380` | L2 cache Valkey |
| `BULLMQ_VALKEY_HOST` / `BULLMQ_VALKEY_PORT` | `localhost` / `6381` | BullMQ queue Valkey |
| `CACHE_L1_*` / `CACHE_L2_*` | enabled, TTLs | Two-tier cache config |
| `QUEUE_*_CONCURRENCY` | per-queue | Alerts/notifications/events/cleanup workers |
| `QUEUE_MAX_ATTEMPTS` / `QUEUE_BACKOFF_DELAY` | `5` / `2000` | Retry policy |
| `QUEUE_DLQ_ENABLED` | `true` | Dead-letter queue |

## Secrets & Security (all fail-closed, `generate-secrets.js`)

| Variable                      | Requirement            | Purpose                       |
| ----------------------------- | ---------------------- | ----------------------------- |
| `JWT_SECRET`                  | ≥ 32 chars             | Access-token signing          |
| `JWT_REFRESH_SECRET`          | ≥ 32 chars             | Refresh-token signing         |
| `JWT_ACCESS_EXPIRY` / `JWT_REFRESH_EXPIRY` | `24h` / `30d` | Token lifetimes           |
| `SESSION_SECRET`              | ≥ 32 chars             | Session signing               |
| `ENCRYPTION_KEY`              | ≥ 32 chars             | General encryption            |
| `MFA_ENCRYPTION_KEY`          | 64 hex chars           | TOTP secret encryption (required to store MFA) |
| `NOTIFICATION_ENCRYPTION_KEY` | 64 hex chars           | Channel credential encryption |
| `LLM_ENCRYPTION_KEY`          | 64 hex chars           | BYOLLM provider key encryption |
| `SECRETS_PROVIDER`            | `env`                  | Secret source                 |

## Auth: OAuth / SSO / reCAPTCHA

- `TELEMETRYFLOW_SSO_*` (google/microsoft/apple/slack/cognito/github/auth0) — feature
  flags that show/hide SSO login buttons (default `false`).
- `OAUTH_GOOGLE_*`, `OAUTH_GITHUB_*` — OAuth client id/secret for social login.
- `TELEMETRYFLOW_RECAPTCHA_SITE_KEY`, `RECAPTCHA_SECRET_KEY`, `RECAPTCHA_MIN_SCORE`
  (`0.5`) — protect public status-page subscribe.

## Email (SMTP)

`SMTP_ENABLED` (`false`), `SMTP_HOST`, `SMTP_PORT` (`587`), `SMTP_SECURE`,
`SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM*`, `SMTP_REPLY_TO`, and
`SMTP_ALLOWED_INTERNAL_HOSTS` (SSRF allowlist). See [Email Templates](../modules/email-templates.md).

## Uptime / Alerting

| Variable                        | Default                               | Purpose                     |
| ------------------------------- | ------------------------------------- | --------------------------- |
| `UPTIME_CHECKER_INTERVAL_MS`    | `30000`                               | Default check cadence       |
| `ALERT_SCHEDULER_ENABLED`       | `true`                                | Enable the alert scheduler  |
| `ALERT_SNAPSHOT_STORAGE_PATH`   | `storage/alert-snapshots`             | SVG snapshot storage        |
| `ALERT_SNAPSHOT_RETENTION_DAYS` | `30`                                  | Snapshot retention          |
| `THROTTLE_TTL` / `THROTTLE_LIMIT` | `60000` / `500`                     | Global rate limit           |

## Seeding

| Variable                | Default         | Purpose                                            |
| ----------------------- | --------------- | -------------------------------------------------- |
| `SEED_DEFAULT_PASSWORD` | `CHANGE_ME_*` (≥12) | Shared password for the 5 seeded tier users. If unset or < 12 chars, the default-users seed is **skipped**. There are no hardcoded default passwords. |
| `SEED_DEMO_DATA`        | `false`         | Seed demo tenant/data                              |
| `SEED_ONLY_MODULES`     | _(empty)_       | Restrict seeding to named modules                  |

## Logging

`LOGGER_TYPE` (`winston`), `LOG_LEVEL` (`info`), `LOG_FORMAT` (`json`),
`LOG_SKIP_PATHS` (`/health,/metrics,…`), and `LOG_FILE_*` rotation settings.

## Docker image / volume overrides

`NODE_VERSION`, `POSTGRES_VERSION` (`18-alpine`), `CLICKHOUSE_VERSION` (`26.7`),
`REDIS_VERSION` (`8-alpine`), `VALKEY_VERSION` (`9-alpine`), plus `CONTAINER_*`,
`PORT_BACKEND` (`3000`), `PORT_FRONTEND` (`8080`) and `DATA_*` / `VOLUMES_BASE_PATH`
bind-mount paths. See [Docker Setup](./docker-setup.md) and [Operations](../operations/runbook.md).

---

> See the annotated [`.env.example`](../../.env.example) for the authoritative,
> complete list — this page summarizes the variables you are most likely to change.
