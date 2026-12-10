#!/bin/bash

set -e

# ─────────────────────────────────────────────────────────────────
# Flags: --yes / -y to skip confirmation (used by db-fresh.sh)
# ─────────────────────────────────────────────────────────────────
SKIP_CONFIRM=false
for arg in "$@"; do
  case "$arg" in
    --yes|-y) SKIP_CONFIRM=true ;;
  esac
done

# ─── Load cache/queue config from .env (dynamic — Valkey by default, Redis optional) ─
ENV_FILE="$(cd "$(dirname "$0")/.." && pwd)/.env"
# env_val <KEY> [default] — first match from .env, quotes + trailing comments stripped
env_val() {
  local key="$1" default="${2:-}" v=""
  if [ -f "$ENV_FILE" ]; then
    v=$(grep -E "^${key}=" "$ENV_FILE" 2>/dev/null | head -1 | sed -E "s/^${key}=//; s/^[\"']//; s/[\"']$//; s/[[:space:]]*#.*$//")
  fi
  echo "${v:-$default}"
}

CACHE_PROVIDER="$(env_val CACHE_L2_PROVIDER valkey)"
CONTAINER_REDIS="$(env_val CONTAINER_REDIS telemetryflow_platform_redis)"
CONTAINER_VALKEY="$(env_val CONTAINER_VALKEY telemetryflow_platform_valkey)"
# BullMQ queue backend: dedicated Valkey instance when BULLMQ_VALKEY_HOST is set,
# else Redis. (Queues need noeviction — never merged onto the allkeys-lru cache.)
if [ -n "$(env_val BULLMQ_VALKEY_HOST "")" ]; then
  QUEUE_CONTAINER="$CONTAINER_VALKEY"
  QUEUE_LABEL="Valkey"
else
  QUEUE_CONTAINER="$CONTAINER_REDIS"
  QUEUE_LABEL="Redis"
fi
QUEUE_DB="$(env_val BULLMQ_VALKEY_DB "$(env_val BULLMQ_REDIS_DB "$(env_val REDIS_QUEUE_DB 1)")")"

if [ "$CACHE_PROVIDER" = "redis" ]; then
  CACHE_CONTAINER="$CONTAINER_REDIS"
  CACHE_DB="$(env_val REDIS_CACHE_DB "$(env_val REDIS_DB 0)")"
  CACHE_LABEL="Redis"
else
  CACHE_CONTAINER="$CONTAINER_VALKEY"
  CACHE_DB="$(env_val VALKEY_DB 0)"
  CACHE_LABEL="Valkey"
fi

# ─── PostgreSQL connection (dynamic — mirror docker-compose defaults) ──────────
# The superuser/db are parameterized everywhere else as ${POSTGRES_USERNAME:-postgres}
# / ${POSTGRES_DB:-telemetryflow_db}; honor the same .env values here instead of
# hardcoding `postgres`, or cleanup fails with "role postgres does not exist".
PG_CONTAINER="$(env_val CONTAINER_POSTGRES telemetryflow_platform_postgres)"
PG_USER="$(env_val POSTGRES_USERNAME postgres)"
PG_DB="$(env_val POSTGRES_DB telemetryflow_db)"

echo "╔══════════════════════════════════════════════════════╗"
echo "║       Database Cleanup - TelemetryFlow Uptime      ║"
echo "╚══════════════════════════════════════════════════════╝"
echo ""
echo "  This will DESTROY all data in:"
echo "    - PostgreSQL   : DROP SCHEMA public CASCADE"
echo "    - ${CACHE_LABEL} DB ${CACHE_DB}  : FLUSHDB (L2 cache, provider=${CACHE_PROVIDER})"
echo "    - ${QUEUE_LABEL} DB ${QUEUE_DB}  : FLUSHDB (BullMQ queues)"
echo "    - ClickHouse   : 14 tables + 74 materialized views"
echo ""

if [ "$SKIP_CONFIRM" = false ]; then
  read -rp "  Are you sure? Type 'yes' to continue: " CONFIRM
  if [ "$CONFIRM" != "yes" ]; then
    echo ""
    echo "  Aborted."
    exit 1
  fi
  echo ""
fi

# ─────────────────────────────────────────────────────────────────
# 1. PostgreSQL Cleanup — DROP + RECREATE public schema
# ─────────────────────────────────────────────────────────────────
echo "🗑️  [1/3] Cleaning PostgreSQL..."
docker exec -i "$PG_CONTAINER" psql -U "$PG_USER" -d "$PG_DB" << EOF
DROP SCHEMA public CASCADE;
CREATE SCHEMA public;
GRANT ALL ON SCHEMA public TO "$PG_USER";
GRANT ALL ON SCHEMA public TO public;
EOF
echo "✅ PostgreSQL cleaned"
echo ""

# ─────────────────────────────────────────────────────────────────
# 2. Cache + Queue Cleanup — flush the configured L2 cache backend
#    (Valkey by default; Redis when CACHE_L2_PROVIDER=redis) and the
#    BullMQ queue DB (always Redis — separate from the cache).
# ─────────────────────────────────────────────────────────────────
echo "🗑️  [2/3] Cleaning ${CACHE_LABEL} cache (DB ${CACHE_DB}) + BullMQ queues (${QUEUE_LABEL} DB ${QUEUE_DB})..."

# Flush L2 cache on the configured backend (Valkey or Redis).
docker exec "$CACHE_CONTAINER" redis-cli -n "$CACHE_DB" FLUSHDB 2>/dev/null || true
echo "  ✓ ${CACHE_LABEL} DB ${CACHE_DB} (cache) flushed"

# Flush BullMQ queues — on the dedicated queue instance (Valkey or Redis, noeviction).
docker exec "$QUEUE_CONTAINER" redis-cli -n "$QUEUE_DB" FLUSHDB 2>/dev/null || true
echo "  ✓ ${QUEUE_LABEL} DB ${QUEUE_DB} (queues) flushed"

echo "✅ ${CACHE_LABEL} cache + ${QUEUE_LABEL} queues cleaned"
echo ""

# ─────────────────────────────────────────────────────────────────
# 3. ClickHouse Cleanup
#    Order: interval views → rollup views → base views → tables
# ─────────────────────────────────────────────────────────────────
echo "🗑️  [3/3] Cleaning ClickHouse..."

# Remove corrupted table metadata (if any)
echo "  Removing corrupted metadata..."
docker exec telemetryflow_platform_clickhouse bash -c '
  rm -rf /var/lib/clickhouse/metadata/telemetryflow_db/audit_logs.sql 2>/dev/null || true
  rm -rf /var/lib/clickhouse/store/f92/f92b0577-6f35-4147-a37c-e4bf675b3084/ 2>/dev/null || true
' 2>/dev/null || true

# Restart ClickHouse to clear loaded tables
echo "  Restarting ClickHouse..."
docker stop telemetryflow_platform_clickhouse >/dev/null 2>&1
docker start telemetryflow_platform_clickhouse >/dev/null 2>&1

# Wait for ClickHouse to be ready
echo "  Waiting for ClickHouse to start..."
for i in {1..30}; do
  if docker exec telemetryflow_platform_clickhouse clickhouse-client --query "SELECT 1" >/dev/null 2>&1; then
    echo "  ✓ ClickHouse ready"
    break
  fi
  sleep 1
done

docker exec -i telemetryflow_platform_clickhouse clickhouse-client --multiquery << 'CHEOF'

-- ═══════════════════════════════════════════════════════════════
-- CORE: Interval Views (1704240000006 / 1704240000007)
-- ═══════════════════════════════════════════════════════════════
DROP VIEW IF EXISTS telemetryflow_db.metrics_5m;
DROP VIEW IF EXISTS telemetryflow_db.metrics_15m;
DROP VIEW IF EXISTS telemetryflow_db.metrics_6h;
DROP VIEW IF EXISTS telemetryflow_db.logs_5m;
DROP VIEW IF EXISTS telemetryflow_db.logs_15m;
DROP VIEW IF EXISTS telemetryflow_db.logs_6h;
DROP VIEW IF EXISTS telemetryflow_db.traces_5m;
DROP VIEW IF EXISTS telemetryflow_db.traces_15m;
DROP VIEW IF EXISTS telemetryflow_db.traces_6h;

-- ═══════════════════════════════════════════════════════════════
-- CORE: Optimization Views (1704240000005)
-- ═══════════════════════════════════════════════════════════════
DROP VIEW IF EXISTS telemetryflow_db.service_latency_percentiles_1h;
DROP VIEW IF EXISTS telemetryflow_db.service_error_rates_1h;
DROP VIEW IF EXISTS telemetryflow_db.traces_1h;
DROP VIEW IF EXISTS telemetryflow_db.logs_1h;
DROP VIEW IF EXISTS telemetryflow_db.metrics_1d;

-- ═══════════════════════════════════════════════════════════════
-- CORE: Logs Views + Table (1704240000002)
-- ═══════════════════════════════════════════════════════════════
DROP VIEW IF EXISTS telemetryflow_db.logs_errors;
DROP VIEW IF EXISTS telemetryflow_db.logs_stats;
DROP TABLE IF EXISTS telemetryflow_db.logs;

-- ═══════════════════════════════════════════════════════════════
-- CORE: Metrics Views + Table (1704240000003)
-- ═══════════════════════════════════════════════════════════════
DROP VIEW IF EXISTS telemetryflow_db.metrics_1h;
DROP VIEW IF EXISTS telemetryflow_db.metrics_1m;
DROP TABLE IF EXISTS telemetryflow_db.metrics;

-- ═══════════════════════════════════════════════════════════════
-- CORE: Traces Views + Table (1704240000004)
-- ═══════════════════════════════════════════════════════════════
DROP VIEW IF EXISTS telemetryflow_db.traces_errors;
DROP VIEW IF EXISTS telemetryflow_db.traces_stats;
DROP TABLE IF EXISTS telemetryflow_db.traces;

-- ═══════════════════════════════════════════════════════════════
-- AUDIT: Interval Views (1709000000002)
-- ═══════════════════════════════════════════════════════════════
DROP VIEW IF EXISTS telemetryflow_db.audit_logs_5m;
DROP VIEW IF EXISTS telemetryflow_db.audit_logs_15m;
DROP VIEW IF EXISTS telemetryflow_db.audit_logs_1h;
DROP VIEW IF EXISTS telemetryflow_db.audit_logs_6h;

-- ═══════════════════════════════════════════════════════════════
-- AUDIT: Base Views + Table (1709000000001)
-- ═══════════════════════════════════════════════════════════════
DROP VIEW IF EXISTS telemetryflow_db.audit_logs_org_activity;
DROP VIEW IF EXISTS telemetryflow_db.audit_logs_user_activity;
DROP VIEW IF EXISTS telemetryflow_db.audit_logs_stats;
DROP TABLE IF EXISTS telemetryflow_db.audit_logs;

-- ═══════════════════════════════════════════════════════════════
-- EXEMPLARS: Interval Views + Table (1708000000010 / 011)
-- ═══════════════════════════════════════════════════════════════
DROP VIEW IF EXISTS telemetryflow_db.exemplars_5m;
DROP VIEW IF EXISTS telemetryflow_db.exemplars_15m;
DROP VIEW IF EXISTS telemetryflow_db.exemplars_1h;
DROP TABLE IF EXISTS telemetryflow_db.exemplars;

-- ═══════════════════════════════════════════════════════════════
-- CORRELATIONS: Interval Views + Table (1708000000020 / 021)
-- ═══════════════════════════════════════════════════════════════
DROP VIEW IF EXISTS telemetryflow_db.signal_correlations_5m;
DROP VIEW IF EXISTS telemetryflow_db.signal_correlations_15m;
DROP VIEW IF EXISTS telemetryflow_db.signal_correlations_1h;
DROP TABLE IF EXISTS telemetryflow_db.signal_correlations;

-- ═══════════════════════════════════════════════════════════════
-- KUBERNETES: Interval Views + Base Views + Table
-- (1711000000015 / 016 / 017)
-- ═══════════════════════════════════════════════════════════════
DROP VIEW IF EXISTS telemetryflow_db.kubernetes_metrics_5m;
DROP VIEW IF EXISTS telemetryflow_db.kubernetes_metrics_15m;
DROP VIEW IF EXISTS telemetryflow_db.kubernetes_metrics_6h;
DROP VIEW IF EXISTS telemetryflow_db.kubernetes_metrics_1d;
DROP VIEW IF EXISTS telemetryflow_db.kubernetes_metrics_1h;
DROP TABLE IF EXISTS telemetryflow_db.kubernetes_metrics;

-- ═══════════════════════════════════════════════════════════════
-- VM: Interval Views + Base Views + Table
-- (1711000000034 / 035 / 036)
-- ═══════════════════════════════════════════════════════════════
DROP VIEW IF EXISTS telemetryflow_db.vm_metrics_5m;
DROP VIEW IF EXISTS telemetryflow_db.vm_metrics_15m;
DROP VIEW IF EXISTS telemetryflow_db.vm_metrics_6h;
DROP VIEW IF EXISTS telemetryflow_db.vm_metrics_1d;
DROP VIEW IF EXISTS telemetryflow_db.vm_metrics_1h;
DROP TABLE IF EXISTS telemetryflow_db.vm_metrics;

-- ═══════════════════════════════════════════════════════════════
-- UPTIME: Interval Views + Base Views + Table
-- (1719000000010 / 011 / 012 / 013)
-- ═══════════════════════════════════════════════════════════════
DROP VIEW IF EXISTS telemetryflow_db.uptime_checks_5m;
DROP VIEW IF EXISTS telemetryflow_db.uptime_checks_15m;
DROP VIEW IF EXISTS telemetryflow_db.uptime_checks_6h;
DROP VIEW IF EXISTS telemetryflow_db.uptime_checks_1d;
DROP VIEW IF EXISTS telemetryflow_db.uptime_checks_1h;
DROP TABLE IF EXISTS telemetryflow_db.uptime_checks;

-- ═══════════════════════════════════════════════════════════════
-- SERVICE MAP: Interval Views + Base Views + Table
-- (1720000000010 / 011)
-- ═══════════════════════════════════════════════════════════════
DROP VIEW IF EXISTS telemetryflow_db.service_map_metrics_5m;
DROP VIEW IF EXISTS telemetryflow_db.service_map_metrics_15m;
DROP VIEW IF EXISTS telemetryflow_db.service_map_metrics_6h;
DROP VIEW IF EXISTS telemetryflow_db.service_map_metrics_1d;
DROP VIEW IF EXISTS telemetryflow_db.service_map_metrics_1h;
DROP TABLE IF EXISTS telemetryflow_db.service_map_metrics;

-- ═══════════════════════════════════════════════════════════════
-- NETWORK MAP: Interval Views + Base Views + Tables
-- (1721500000010 / 011)
-- ═══════════════════════════════════════════════════════════════
DROP VIEW IF EXISTS telemetryflow_db.network_map_traffic_5m;
DROP VIEW IF EXISTS telemetryflow_db.network_map_traffic_15m;
DROP VIEW IF EXISTS telemetryflow_db.network_map_traffic_6h;
DROP VIEW IF EXISTS telemetryflow_db.network_map_traffic_1d;
DROP VIEW IF EXISTS telemetryflow_db.network_map_traffic_1h;
DROP TABLE IF EXISTS telemetryflow_db.network_map_traffic;

DROP VIEW IF EXISTS telemetryflow_db.network_map_connection_metrics_5m;
DROP VIEW IF EXISTS telemetryflow_db.network_map_connection_metrics_15m;
DROP VIEW IF EXISTS telemetryflow_db.network_map_connection_metrics_6h;
DROP VIEW IF EXISTS telemetryflow_db.network_map_connection_metrics_1d;
DROP VIEW IF EXISTS telemetryflow_db.network_map_connection_metrics_1h;
DROP TABLE IF EXISTS telemetryflow_db.network_map_connection_metrics;

-- ═══════════════════════════════════════════════════════════════
-- LLM: Interval Views + Base Views + Table
-- (1721000000010 / 011)
-- ═══════════════════════════════════════════════════════════════
DROP VIEW IF EXISTS telemetryflow_db.llm_usage_5m_mv;
DROP VIEW IF EXISTS telemetryflow_db.llm_usage_15m_mv;
DROP VIEW IF EXISTS telemetryflow_db.llm_usage_6h_mv;
DROP VIEW IF EXISTS telemetryflow_db.llm_usage_daily_mv;
DROP VIEW IF EXISTS telemetryflow_db.llm_usage_hourly_mv;
DROP VIEW IF EXISTS telemetryflow_db.llm_context_analytics_mv;
DROP TABLE IF EXISTS telemetryflow_db.llm_usage_raw;

-- ═══════════════════════════════════════════════════════════════
-- Migration tracking table
-- ═══════════════════════════════════════════════════════════════
DROP TABLE IF EXISTS telemetryflow_db.schema_migrations;

-- ═══════════════════════════════════════════════════════════════
-- Stale objects in default database
-- (Legacy migrations that were missing ${database}. prefix)
-- ═══════════════════════════════════════════════════════════════
DROP VIEW IF EXISTS default.kubernetes_metrics_1d;
DROP VIEW IF EXISTS default.kubernetes_metrics_1h;
DROP TABLE IF EXISTS default.kubernetes_metrics;
DROP VIEW IF EXISTS default.vm_metrics_1d;
DROP VIEW IF EXISTS default.vm_metrics_1h;
DROP TABLE IF EXISTS default.vm_metrics;
DROP TABLE IF EXISTS default.exemplars;
DROP TABLE IF EXISTS default.signal_correlations;
DROP TABLE IF EXISTS default.service_map_metrics;
DROP TABLE IF EXISTS default.network_map_traffic;
DROP TABLE IF EXISTS default.network_map_connection_metrics;
DROP TABLE IF EXISTS default.llm_usage_raw;
DROP TABLE IF EXISTS default.uptime_checks;

CHEOF
echo "✅ ClickHouse cleaned"
echo ""

# ─────────────────────────────────────────────────────────────────
# 3b. ClickHouse Internal Log Purge
#     The system.*_log tables (text_log, trace_log, query_log, ...)
#     grow unbounded at the default trace level — text_log alone hit
#     17 GiB in ~10h, /var/log/*.log another 1.9 GiB. TRUNCATE clears
#     existing data; ALTER ... MODIFY TTL applies a 1-day TTL so future
#     growth self-cleans. Config mirror: config/clickhouse/config.d/logging.xml.
# ─────────────────────────────────────────────────────────────────
echo "🧹 [3b/3] Purging ClickHouse internal logs..."

CH_LOG_TABLES=(
  text_log trace_log query_log query_views_log part_log
  metric_log asynchronous_metric_log asynchronous_insert_log
  background_schedule_pool_log query_metric_log error_log
  processors_profile_log opentelemetry_span_log
)

for t in "${CH_LOG_TABLES[@]}"; do
  if docker exec telemetryflow_platform_clickhouse clickhouse-client --query "TRUNCATE TABLE IF EXISTS system.$t" >/dev/null 2>&1; then
    echo "    ✓ system.$t truncated"
  else
    echo "    ⊘ system.$t skipped (read-only — relies on TTL config)"
  fi
done

# Apply short TTL on the high-volume tables (metadata op — works on read-only).
docker exec telemetryflow_platform_clickhouse clickhouse-client --multiquery <<'TTLEOF' 2>/dev/null || true
ALTER TABLE system.text_log                MODIFY TTL event_date + INTERVAL 1 DAY;
ALTER TABLE system.trace_log               MODIFY TTL event_date + INTERVAL 1 DAY;
ALTER TABLE system.query_log               MODIFY TTL event_date + INTERVAL 1 DAY;
ALTER TABLE system.query_views_log         MODIFY TTL event_date + INTERVAL 1 DAY;
ALTER TABLE system.part_log                MODIFY TTL event_date + INTERVAL 1 DAY;
ALTER TABLE system.metric_log              MODIFY TTL event_date + INTERVAL 2 DAY;
ALTER TABLE system.asynchronous_metric_log MODIFY TTL event_date + INTERVAL 2 DAY;
TTLEOF

# Cap /var/log/clickhouse-server — truncate active logs, drop rotated archives.
docker exec telemetryflow_platform_clickhouse bash -c '
  rm -f /var/log/clickhouse-server/*.gz 2>/dev/null || true
  : > /var/log/clickhouse-server/clickhouse-server.log 2>/dev/null || true
  : > /var/log/clickhouse-server/clickhouse-server.err.log 2>/dev/null || true
' 2>/dev/null || true

echo "✅ ClickHouse internal logs purged (system.*_log + /var/log/*.log)"
echo ""

# ─────────────────────────────────────────────────────────────────
# Summary
# ─────────────────────────────────────────────────────────────────
echo "╔════════════════════════════════════════════════════════════╗"
echo "║   All databases + caches cleaned successfully!             ║"
echo "║                                                            ║"
echo "║   PostgreSQL        : public schema recreated              ║"
echo "║   ${CACHE_LABEL} DB ${CACHE_DB}       : L2 cache flushed                     ║"
echo "║   Redis DB ${QUEUE_DB}        : BullMQ queues flushed                ║"
echo "║   ClickHouse        : 14 tables + 74 views dropped         ║"
echo "║   ClickHouse logs   : system.*_log truncated + TTL applied ║"
echo "║                                                            ║"
echo "║   Next: pnpm db:migrate:seed                               ║"
echo "╚════════════════════════════════════════════════════════════╝"