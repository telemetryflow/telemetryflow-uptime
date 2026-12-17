# TelemetryFlow Uptime — Troubleshooting & FAQ

> 📚 **[Documentation Home](../README.md)** · [Getting Started](../getting-started/installation.md) · [Configuration](../getting-started/configuration.md) · [Operations](./runbook.md)

Common issues and their fixes. For Docker-specific diagnostics also see
[Docker Setup → Troubleshooting](../getting-started/docker-setup.md#troubleshooting).

## Startup

**Backend exits immediately / refuses to boot with a secret error.**
Secrets are **fail-closed**. A `CHANGE_ME_*` placeholder or a secret shorter than
its minimum (JWT/SESSION/ENCRYPTION ≥ 32 chars; MFA/NOTIFICATION/LLM keys 64 hex)
aborts boot. Fix: `node scripts/generate-secrets.js --env >> .env` and replace
every placeholder. See [Configuration → Secrets](../getting-started/configuration.md#secrets--security-all-fail-closed-generate-secretsjs).

**`docker compose up` shows services as `unhealthy` / backend can't connect.**
The backend waits on healthy databases. Check order and health:

```bash
docker compose --profile core ps
docker compose --profile core logs postgres clickhouse
```

Verify `POSTGRES_*` / `CLICKHOUSE_*` in `.env` match the container credentials.

**Port already in use.**
Default host ports: frontend `8080`, backend `3000`, postgres `5432`, clickhouse
`8123/9000`, redis `6379`, valkey `6380`, queue-valkey `6381`. Override via the
`PORT_*` / `*_PORT` variables or free the port.

## Database

**Migrations fail or tables are missing.**
Run migrations explicitly and check both engines:

```bash
make db-migrate               # Postgres + ClickHouse
make db-migrate-postgres
make db-migrate-clickhouse
```

For a clean slate in dev: `make db-fresh` (drops, migrates, seeds).

**No users / cannot log in after seeding.**
The default-users seed is **skipped** when `SEED_DEFAULT_PASSWORD` is unset or
< 12 chars. Set it, then `make db-seed` (or `make db-fresh`). All five tier users
share that password; rotate per environment.

**ClickHouse inserts seem delayed.**
Async inserts are enabled by default (`CH_ASYNC_INSERT=1`); check-result and
audit rows flush on the async-insert timer (`CH_ASYNC_BUSY_TIMEOUT_MS`).

## Authentication & access

**401 on every request.** Access token expired/missing — the client should refresh
via `auth/refresh`. Confirm `JWT_SECRET`/`JWT_REFRESH_SECRET` are stable across
restarts (a regenerated secret invalidates all tokens).

**403 / permission denied.** The platform is **default-deny** (zero-trust route
guard). The caller's RBAC tier lacks the permission, or the resource is in another
organization (tenant isolation). Check the user's tier vs the required permission.

**SSO buttons do nothing.** SSO is flag-gated. Enable the relevant
`TELEMETRYFLOW_SSO_*` flag **and** configure the matching `OAUTH_*` client
id/secret. (In the shipped defaults SSO buttons are hidden/inert.)

## Monitoring & alerting

**Monitors not running / no check results.** Confirm the scheduler is active and
`queue-valkey` is healthy; check `UPTIME_CHECKER_INTERVAL_MS` and per-monitor
intervals. Inspect the queue at `GET /admin/queues` (platform-admin).

**Alerts fire but no notification arrives.** Verify the channel config and that
`SMTP_ENABLED=true` (for email) with valid `SMTP_*`. Channel credentials are
encrypted with `NOTIFICATION_ENCRYPTION_KEY` — if that key changed, existing
channel secrets can no longer be decrypted and must be re-entered. Outbound SMTP/
webhook targets are SSRF-screened (`SMTP_ALLOWED_INTERNAL_HOSTS` allowlist).

**Status-page subscribe rejected.** reCAPTCHA is enforced — set
`TELEMETRYFLOW_RECAPTCHA_SITE_KEY` + `RECAPTCHA_SECRET_KEY`; submissions below
`RECAPTCHA_MIN_SCORE` are refused.

## AI Assistant

**"Ask TFO-Assistant" returns a provider error.** BYOLLM requires a configured LLM
provider with a valid, in-date API key (encrypted with `LLM_ENCRYPTION_KEY`). Add/
update the provider under the AI settings.

## Frontend

**Blank page / API calls fail in the browser.** Check `TELEMETRYFLOW_API_URL` /
`TELEMETRYFLOW_IAM_API_URL` resolve to the backend and that `CORS_ORIGIN` on the
backend allows the frontend origin. For UI-only work without a backend, set
`TELEMETRYFLOW_USE_MOCK=true`.

**TLS/mixed-content errors behind a proxy.** Set the public `APP_URL` to the HTTPS
origin and `TRUST_PROXY` correctly; terminate TLS at Nginx/ingress. See
[Operations → TLS](./runbook.md#tls--https-certbot-cloudflare-dns-01).

## Known limitations (this release)

- Chart "Run query" bars and monitor **groups** (`uptime/groups`) are mock-backed.
- SSO login is present but inert by default (not in the Uptime scope).

## Still stuck?

- Backend logs: `docker compose --profile core logs -f backend`
- Health: `GET /health`, version: `GET /version`
- Open an issue referencing [SECURITY.md](../../SECURITY.md) for anything sensitive.
