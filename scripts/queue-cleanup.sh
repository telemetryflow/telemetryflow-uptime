#!/usr/bin/env bash
# queue-cleanup.sh — manual BullMQ/valkey queue cleanup for the telemetry pipeline.
#
# WHY: the OTLP ingestion consumer can stall (e.g. ClickHouse memory-limit
# errors), so jobs pile up in `waiting` faster than the 5-min maintenance
# scheduler (queue-maintenance.scheduler.ts) + removeOnComplete/removeOnFail
# retention can drain them. Because queue-valkey runs `noeviction`, once it
# hits maxmemory EVERY enqueue (incl. unrelated domain events) fails with
# "OOM command not allowed", which surfaces as 500s across the app.
#
# This script drains the stuck OTLP ingestion queue and trims the oversized
# BullMQ event streams. It touches ONLY the telemetry-pipeline queues — never
# Postgres/ClickHouse data or business queues (notifications/reports).
#
# Usage:
#   ./scripts/queue-cleanup.sh                 # dry-run: report memory + queue depths
#   ./scripts/queue-cleanup.sh --apply         # perform the cleanup
#   KUBECONFIG=... NAMESPACE=... POD=... ./scripts/queue-cleanup.sh --apply
#
# Env (with defaults):
#   KUBECONFIG   ~/.kube/config-tfo-platform-demo
#   NAMESPACE    observability
#   POD          queue-valkey-0
#   REDIS_DB     0
set -euo pipefail

KUBECONFIG_FILE="${KUBECONFIG:-$HOME/.kube/config-tfo-platform-demo}"
NAMESPACE="${NAMESPACE:-observability}"
POD="${POD:-queue-valkey-0}"
DB="${REDIS_DB:-0}"
APPLY="${1:-}"

kc() { kubectl --kubeconfig "$KUBECONFIG_FILE" -n "$NAMESPACE" "$@"; }
rc() { kc exec "$POD" -- redis-cli -n "$DB" "$@"; }

echo "== queue-valkey cleanup ($NAMESPACE/$POD db$DB) =="
echo "-- BEFORE --"
kc exec "$POD" -- redis-cli -n "$DB" INFO memory 2>/dev/null | grep -E "used_memory_human|maxmemory_human|maxmemory_policy" || true
echo "otlp-ingestion waiting: $(rc LLEN bull:otlp-ingestion:wait 2>/dev/null || echo '?')"
echo "dead-letter stream:     $(rc XLEN bull:dead-letter:events 2>/dev/null || echo '?')"
echo "telemetry-proc stream:  $(rc XLEN bull:telemetry-processing:events 2>/dev/null || echo '?')"

if [[ "$APPLY" != "--apply" ]]; then
  echo ""
  echo "DRY RUN — re-run with --apply to drain otlp-ingestion + trim streams."
  exit 0
fi

echo "-- APPLYING --"
# Drain the whole otlp-ingestion queue namespace (waiting jobs + payloads).
# UNLINK = non-blocking DEL. Batched so a huge keyspace doesn't build one arg list.
kc exec "$POD" -- sh -c \
  "redis-cli -n $DB --scan --pattern 'bull:otlp-ingestion:*' | xargs -r -n 300 redis-cli -n $DB UNLINK >/dev/null; echo 'drained otlp-ingestion'"
# Trim the append-only event streams to a small tail (debug window only).
rc XTRIM bull:dead-letter:events MAXLEN 100 >/dev/null && echo "trimmed dead-letter:events -> 100"
rc XTRIM bull:telemetry-processing:events MAXLEN 100 >/dev/null && echo "trimmed telemetry-processing:events -> 100"

echo "-- AFTER --"
kc exec "$POD" -- redis-cli -n "$DB" INFO memory 2>/dev/null | grep -E "used_memory_human" || true
echo "keys: $(rc DBSIZE 2>/dev/null || echo '?')"
echo "Done. If it refills quickly, the OTLP consumer is stuck (check backend logs"
echo "for ClickHouse memory-limit errors) and/or lower QUEUE_TELEMETRY_MAX_WAITING."
