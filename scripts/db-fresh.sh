#!/bin/bash

set -e

# ─────────────────────────────────────────────────────────────────
# db-fresh.sh — Full database reset pipeline with confirmations
#
# Pipeline: cleanup → migrate (PG + CH) → seed (PG + CH)
#
# Flags:
#   --yes / -y    Skip all confirmations (for CI)
# ─────────────────────────────────────────────────────────────────

SKIP_CONFIRM=false
for arg in "$@"; do
  case "$arg" in
    --yes|-y) SKIP_CONFIRM=true ;;
  esac
done

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

# ─── Helper ──────────────────────────────────────────────────────
confirm_step() {
  local STEP_NAME="$1"
  if [ "$SKIP_CONFIRM" = false ]; then
    echo ""
    read -rp "  Proceed with ${STEP_NAME}? [Y/n] " ANSWER
    case "$ANSWER" in
      [nN]|[nN][oO])
        echo "  Skipped ${STEP_NAME}."
        return 1
        ;;
    esac
  fi
  return 0
}

# ═════════════════════════════════════════════════════════════════
echo ""
echo "╔═══════════════════════════════════════════════════════╗"
echo "║   Database Fresh Reset - TelemetryFlow Uptime         ║"
echo "╠═══════════════════════════════════════════════════════╣"
echo "║                                                       ║"
echo "║   Step 1: Cleanup  (PostgreSQL + Cache + ClickHouse)  ║"
echo "║   Step 2: Migrate  (PG tables + CH tables/views)      ║"
echo "║   Step 3: Seed     (PG seed data + CH seed data)      ║"
echo "║                                                       ║"
echo "╚═══════════════════════════════════════════════════════╝"
echo ""

# ═════════════════════════════════════════════════════════════════
# Step 1: Cleanup
# ═════════════════════════════════════════════════════════════════
if confirm_step "CLEANUP (destroy all data)"; then
  echo ""
  bash "$SCRIPT_DIR/db-cleanup.sh" --yes
  echo ""
else
  echo "  Cannot continue without cleanup. Aborting."
  exit 1
fi

# ═════════════════════════════════════════════════════════════════
# Step 2: Migrate
# ═════════════════════════════════════════════════════════════════
echo "╔═══════════════════════════════════════════════════════╗"
echo "║   Step 2: Running Migrations                          ║"
echo "╠═══════════════════════════════════════════════════════╣"
echo "║   PostgreSQL : 20 modules (IAM, Auth, LLM, ...)       ║"
echo "║   ClickHouse : 10 modules (Core, Audit, K8s, ...)     ║"
echo "╚═══════════════════════════════════════════════════════╝"

if confirm_step "MIGRATE (create tables + views)"; then
  echo ""

  echo "📦 [2a/3] Running PostgreSQL migrations..."
  cd "$ROOT_DIR"
  TS_NODE_PROJECT=backend/tsconfig.json npx ts-node backend/src/database/postgres/migration-runner.ts
  echo ""

  echo "📦 [2b/3] Running ClickHouse migrations..."
  TS_NODE_PROJECT=backend/tsconfig.json npx ts-node backend/src/database/clickhouse/migration-runner.ts
  echo ""

  echo "✅ All migrations completed"
  echo ""
else
  echo "  Skipped migrations. Database is empty."
  echo "  Run 'pnpm db:migrate' manually when ready."
  exit 0
fi

# ═════════════════════════════════════════════════════════════════
# Step 3: Seed
# ═════════════════════════════════════════════════════════════════
echo "╔═══════════════════════════════════════════════════════╗"
echo "║   Step 3: Running Seeds                               ║"
echo "╠═══════════════════════════════════════════════════════╣"
echo "║   PostgreSQL : 19 modules (8 core + 11 mock-only)     ║"
echo "║   ClickHouse :  3 modules (Audit, LLM, Uptime)        ║"
echo "╚═══════════════════════════════════════════════════════╝"

if confirm_step "SEED (insert sample data)"; then
  echo ""

  echo "🌱 [3a/3] Running PostgreSQL seeds..."
  TS_NODE_PROJECT=backend/tsconfig.json npx ts-node backend/src/database/postgres/seed-runner.ts
  echo ""

  echo "🌱 [3b/3] Running ClickHouse seeds..."
  TS_NODE_PROJECT=backend/tsconfig.json npx ts-node backend/src/database/clickhouse/seed-runner.ts
  echo ""

  echo "✅ All seeds completed"
  echo ""
else
  echo "  Skipped seeds. Tables are empty."
  echo "  Run 'pnpm db:seed' manually when ready."
  exit 0
fi

# ═════════════════════════════════════════════════════════════════
# Done
# ═════════════════════════════════════════════════════════════════
echo "╔═══════════════════════════════════════════════════════╗"
echo "║   Database fresh reset completed!                     ║"
echo "║                                                       ║"
echo "║   ✓ Cleanup   : PG + Cache + CH wiped                 ║"
echo "║   ✓ Migrate   : PG tables + CH tables/views created   ║"
echo "║   ✓ Seed      : Sample data inserted                  ║"
echo "║                                                       ║"
echo "║   Ready to start: pnpm dev                            ║"
echo "╚═══════════════════════════════════════════════════════╝"
