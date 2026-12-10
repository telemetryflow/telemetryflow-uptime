# TelemetryFlow Uptime -- Docker Deployment Guide

> 📚 **[Documentation Home](./README.md)** — part of the TelemetryFlow Uptime v2.6.0 Wiki

- **Version:** 2.6.0
- **API Prefix:** `/api/v2`
- **License:** Apache-v2.0 -- Telemetri Data Indonesia

---

## Prerequisites

- Docker Engine 20.10+
- Docker Compose v2+
- Minimum 4 GB RAM, 2 CPU cores
- 20 GB disk space for volumes
- Ports 3000, 5432, 6379, 6380, 6381, 8080, 8123, 9000 available

---

## Quick Start

```bash
# Clone the repository
git clone https://github.com/telemetryflow/telemetryflow-uptime.git
cd telemetryflow-uptime

# Copy and configure environment, then generate secrets
cp .env.example .env
node scripts/generate-secrets.js --env >> .env   # fill in the CHANGE_ME_* values

# Start the full application stack
docker compose --profile core up -d

# Verify all services are healthy
docker compose ps
```

The application will be available at `http://localhost:8080` (frontend) and
`http://localhost:3000/api/v2` (API). Swagger UI is at `http://localhost:3000/api`.

---

## Docker Profiles

The Docker Compose file uses profiles to control which services start:

| Profile | Services                                                                   | Use Case                  |
| ------- | -------------------------------------------------------------------------- | ------------------------- |
| `core`  | PostgreSQL, ClickHouse, Redis, Valkey, Queue-Valkey, Backend, Frontend     | Full application stack    |
| `tools` | Portainer                                                                  | Infrastructure management |

```bash
# Full application stack
docker compose --profile core up -d

# Include optional management tools
docker compose --profile core --profile tools up -d
```

> TelemetryFlow Uptime does not ingest OTLP telemetry — there is no collector,
> agent, tracing backend, NATS, or gRPC ingest port in this stack.

---

## Service Architecture

```mermaid
graph TB
    subgraph net["Docker Network: 172.151.0.0/16"]
        FE[Frontend<br/>Nginx :80<br/>172.151.151.15]
        BE[Backend<br/>NestJS :3000<br/>172.151.151.10]
        PG[PostgreSQL 18<br/>:5432<br/>172.151.151.20]
        CH[ClickHouse 26.7<br/>:8123 :9000<br/>172.151.151.40]
        RD[Redis 8<br/>:6379<br/>172.151.151.50]
        VK[Valkey 9 (cache)<br/>:6380<br/>172.151.151.51]
        QVK[Queue-Valkey 9<br/>:6381<br/>172.151.151.52]
    end

    USER[User Browser] -->|"HTTP :8080"| FE
    FE -->|"API Proxy :3000"| BE
    BE -->|"SQL"| PG
    BE -->|"HTTP :8123"| CH
    BE -->|"Sessions"| RD
    BE -->|"L2 cache"| VK
    BE -->|"BullMQ jobs"| QVK

    style FE fill:#4FC08D,color:#fff
    style BE fill:#E0234E,color:#fff
    style PG fill:#4169E1,color:#fff
    style CH fill:#FFCC00,color:#333
    style RD fill:#DC382D,color:#fff
    style VK fill:#2496ED,color:#fff
    style QVK fill:#1D63A8,color:#fff
```

---

## Service Details

| Service        | Image                                         | Port(s)                          | Purpose                             | Profile |
| -------------- | --------------------------------------------- | -------------------------------- | ----------------------------------- | ------- |
| `postgres`     | `postgres:18-alpine`                          | 5432                             | Primary relational database         | core    |
| `clickhouse`   | `clickhouse/clickhouse-server:26.7`           | 8123 (HTTP), 9000, 9363 (Metrics)| Time-series analytics, audit logs   | core    |
| `redis`        | `redis:8-alpine`                              | 6379                             | Session store, BullMQ fallback      | core    |
| `valkey`       | `valkey/valkey:9-alpine`                      | 6380                             | L2 cache (`allkeys-lru`)            | core    |
| `queue-valkey` | `valkey/valkey:9-alpine`                      | 6381                             | BullMQ backing store (`noeviction`) | core    |
| `backend`      | `telemetryflow/telemetryflow-uptime`          | 3000                             | NestJS API server                   | core    |
| `frontend`     | `telemetryflow/telemetryflow-uptime-viz` | 80 (host 8080)                   | Vue 3 SPA via Nginx                 | core    |
| `portainer`    | `portainer/portainer-ce:latest`               | 9100, 9443                       | Docker management UI                | tools   |

---

## Environment Configuration

All configuration is managed through the `.env` file. Copy `.env.example` as a
starting point, then generate secrets:

```bash
cp .env.example .env
node scripts/generate-secrets.js --env >> .env
```

### Critical Variables

| Variable                      | Default       | Description                                  |
| ----------------------------- | ------------- | -------------------------------------------- |
| `NODE_ENV`                    | `development` | Set to `production` for deployment           |
| `JWT_SECRET`                  | (required)    | JWT signing key (32+ characters)             |
| `JWT_REFRESH_SECRET`          | (required)    | Refresh token signing key (32+ characters)   |
| `SESSION_SECRET`              | (required)    | Session encryption key (32+ characters)      |
| `ENCRYPTION_KEY`              | (required)    | General data encryption key                  |
| `MFA_ENCRYPTION_KEY`          | (required)    | MFA/TOTP secret encryption key               |
| `NOTIFICATION_ENCRYPTION_KEY` | (required)    | Notification channel credential encryption   |
| `LLM_ENCRYPTION_KEY`          | (required)    | BYOLLM provider API-key encryption           |
| `CORS_ORIGIN`                 | `*`           | Allowed origins (restrict in production)     |
| `POSTGRES_PASSWORD`           | (required)    | PostgreSQL password (fail-closed)            |
| `CLICKHOUSE_PASSWORD`         | (required)    | ClickHouse password (fail-closed)            |
| `REDIS_PASSWORD`              | (empty)       | Redis password (set in production)           |
| `SEED_DEFAULT_PASSWORD`       | (required)    | Bootstrap admin seed password (>=12 chars)   |

### Database / Cache Configuration

| Variable             | Default            | Description                                |
| -------------------- | ------------------ | ------------------------------------------ |
| `POSTGRES_HOST`      | `postgres`         | PostgreSQL host (container name in Docker) |
| `POSTGRES_PORT`      | `5432`             | PostgreSQL port                            |
| `POSTGRES_DB`        | `telemetryflow_db` | Database name                              |
| `POSTGRES_USERNAME`  | `postgres`         | Database user                              |
| `CLICKHOUSE_HOST`    | `clickhouse`       | ClickHouse host                            |
| `CLICKHOUSE_PORT`    | `8123`             | ClickHouse HTTP port                       |
| `CLICKHOUSE_DB`      | `telemetryflow_db` | ClickHouse database                        |
| `REDIS_HOST`         | `redis`            | Redis host                                 |
| `VALKEY_HOST`        | `valkey`           | Valkey (L2 cache) host                     |
| `BULLMQ_VALKEY_HOST` | `queue-valkey`     | Dedicated BullMQ queue host                |

### Generate Secure Secrets

```bash
node scripts/generate-secrets.js --env
```

This prints cryptographically secure random values for all secret fields. It
never writes or commits files — copy the output into your (gitignored) `.env`.

---

## Volume Management

All persistent data is stored under `VOLUMES_BASE_PATH` (default:
`/opt/data/docker/telemetryflow-uptime`).

| Service      | Host Path                              | Container Path               | Purpose                 |
| ------------ | -------------------------------------- | ---------------------------- | ----------------------- |
| PostgreSQL   | `${VOLUMES_BASE_PATH}/postgresql`      | `/var/lib/postgresql/data`   | Database files          |
| ClickHouse   | `${VOLUMES_BASE_PATH}/clickhouse/data` | `/var/lib/clickhouse`        | Time-series data        |
| ClickHouse   | `${VOLUMES_BASE_PATH}/clickhouse/logs` | `/var/log/clickhouse-server` | Server logs             |
| Redis        | `${VOLUMES_BASE_PATH}/redis`           | `/data`                      | Persistence (AOF + RDB) |
| Valkey       | `${VOLUMES_BASE_PATH}/valkey`          | `/data`                      | Cache persistence       |
| Queue-Valkey | `${VOLUMES_BASE_PATH}/queue-valkey`    | `/data`                      | Queue persistence       |
| Portainer    | `${VOLUMES_BASE_PATH}/portainer`       | `/data`                      | Portainer data          |

### Backup

```bash
# PostgreSQL backup
docker exec telemetryflow_uptime_postgres pg_dump -U postgres telemetryflow_db > backup.sql

# ClickHouse backup
docker exec telemetryflow_uptime_clickhouse clickhouse-client --query "BACKUP DATABASE telemetryflow_db TO Disk('backups', 'backup.zip')"
```

### Restore

```bash
# PostgreSQL restore
cat backup.sql | docker exec -i telemetryflow_uptime_postgres psql -U postgres telemetryflow_db
```

---

## Health Checks

Each infrastructure service has a health check configured:

| Service      | Check Command                                 | Interval | Timeout | Retries |
| ------------ | --------------------------------------------- | -------- | ------- | ------- |
| PostgreSQL   | `pg_isready -U postgres -d telemetryflow_db`  | 10s      | 5s      | 5       |
| ClickHouse   | `wget --spider -q http://localhost:8123/ping` | 10s      | 5s      | 5       |
| Redis        | `redis-cli ping`                              | 10s      | 5s      | 5       |
| Valkey       | `valkey-cli ping`                             | 10s      | 5s      | 5       |
| Queue-Valkey | `valkey-cli ping`                             | 10s      | 5s      | 5       |

The `backend` service uses `depends_on` with `condition: service_healthy` to
ensure all data stores are ready before starting.

---

## Networking

All services run on a dedicated bridge network:

- **Network name:** `telemetryflow_platform_net`
- **Subnet:** `172.151.0.0/16`
- **Driver:** bridge

### Static IP Assignments

| Service      | IP Address     |
| ------------ | -------------- |
| Portainer    | 172.151.151.5  |
| Backend      | 172.151.151.10 |
| Frontend     | 172.151.151.15 |
| PostgreSQL   | 172.151.151.20 |
| ClickHouse   | 172.151.151.40 |
| Redis        | 172.151.151.50 |
| Valkey       | 172.151.151.51 |
| Queue-Valkey | 172.151.151.52 |

---

## Building Custom Images

### Backend Image

```bash
docker build -f Dockerfile.backend -t telemetryflow/telemetryflow-uptime:local .
```

The backend image:

- Based on `node:24.22.3-trixie-slim`
- Multi-stage build (install, build, production)
- Runs as non-root user
- Exposes port 3000 (HTTP only — no OTLP/gRPC ingest)

### Frontend Image

```bash
docker build -f Dockerfile.frontend -t telemetryflow/telemetryflow-uptime-viz:local .
```

The frontend image:

- Multi-stage build: Node.js build + Nginx serve
- Nginx configured to proxy `/api` requests to the backend
- Exposes port 80

---

## Docker Compose Commands Reference

```bash
# Start services
docker compose --profile core up -d

# Stop services
docker compose --profile core down

# View logs
docker compose logs -f backend
docker compose logs -f postgres

# Restart a single service
docker compose restart backend

# Pull latest images
docker compose pull

# Rebuild after code changes
docker compose --profile core up -d --build

# Check service status
docker compose ps

# Execute commands in containers
docker compose exec backend sh
docker compose exec postgres psql -U postgres telemetryflow_db

# View resource usage
docker stats
```

---

## Production Deployment Checklist

- [ ] `NODE_ENV` set to `production`
- [ ] All secrets generated with `node scripts/generate-secrets.js --env`
- [ ] `CORS_ORIGIN` set to specific trusted domains (no wildcard)
- [ ] `POSTGRES_PASSWORD` / `CLICKHOUSE_PASSWORD` set (fail-closed — required)
- [ ] `REDIS_PASSWORD` / `VALKEY_PASSWORD` set to strong passwords
- [ ] `SEED_DEFAULT_PASSWORD` set before the first seed
- [ ] `SWAGGER_ENABLED=false`
- [ ] HTTPS/TLS configured at reverse proxy level (Nginx/Traefik)
- [ ] `SMTP_ENABLED=true` with production SMTP credentials
- [ ] Backup schedule configured for PostgreSQL and ClickHouse
- [ ] Health check endpoints monitored externally
- [ ] Log aggregation configured (Winston file transport)
- [ ] Volume permissions verified
- [ ] Firewall rules restrict exposed ports to only what is needed
- [ ] Port 8080 (frontend) is the only externally exposed application port

---

## Troubleshooting

### Backend fails to start

```bash
# Check if all dependencies are healthy
docker compose ps

# Check backend logs
docker compose logs backend

# Verify database connectivity
docker compose exec backend sh -c "nc -z postgres 5432 && echo OK || echo FAIL"
```

### PostgreSQL connection refused

```bash
# Check PostgreSQL health
docker compose exec postgres pg_isready

# Verify credentials match .env
docker compose exec postgres psql -U postgres -d telemetryflow_db -c "SELECT 1"
```

### ClickHouse not responding

```bash
# Check ClickHouse health
docker exec telemetryflow_uptime_clickhouse wget -q -O- http://localhost:8123/ping

# Check ClickHouse logs
docker compose logs clickhouse --tail 50
```

### Redis / Valkey connection issues

```bash
# Test connectivity
docker compose exec redis redis-cli ping
docker compose exec valkey valkey-cli ping
docker compose exec queue-valkey valkey-cli ping
```

### Frontend shows blank page

```bash
# Check if backend is reachable from frontend container
docker compose exec frontend wget -q -O- http://backend:3000/health

# Check Nginx config
docker compose exec frontend nginx -t
```

### Reset all data

```bash
# Stop and remove containers, volumes, and network
docker compose --profile core --profile tools down -v

# Start fresh
docker compose --profile core up -d
```
