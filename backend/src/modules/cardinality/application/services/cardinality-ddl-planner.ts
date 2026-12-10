/**
 * Cardinality Wave 5 — guarded DDL planner (pure, no I/O).
 *
 * Turns an approved tier move (`beforeTier → afterTier`) into a concrete,
 * SAFE ClickHouse DDL plan. The ONLY mechanism this wave uses is a per-column
 * data-skipping index (ADD / MATERIALIZE / DROP INDEX) — it NEVER drops a
 * column, rewrites data, or touches the ORDER BY sort key. Moves that would
 * require a sort-key change (T1/key tier) are returned as `unsupported` so the
 * executor refuses them instead of attempting a destructive rebuild
 * (ClickHouse rejects `ALTER ... UPDATE` on key columns — see backend/CLAUDE.md).
 *
 * Identifier safety (Audy-CRITICAL): ClickHouse cannot bind identifiers as
 * query params, so table/column/index names are interpolated into DDL. Every
 * identifier is validated here against a strict allowlist regex, and the caller
 * MUST additionally confirm the (table,column) exists in the registered catalog
 * (`obs_catalog_columns`) before any of this DDL is executed. Raw client input
 * is never interpolated.
 */

import type { CardinalityTier } from "../../domain/repositories/ICardinalityReadRepository";

/** Strict ClickHouse identifier: letters, digits, underscore; not digit-first. */
export const IDENTIFIER_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;

/** ClickHouse partition id token (from system.parts.partition_id). */
export const PARTITION_ID_RE = /^[A-Za-z0-9_-]+$/;

/** GRANULARITY for a materialized skip index (marks-per-granule). */
export const SKIP_INDEX_GRANULARITY = 4;

/** Skip-index expression by target tier (safe, pruning-only). */
const TIER_INDEX_TYPE: Partial<Record<CardinalityTier, string>> = {
  // T2 = skip-index tier: a `set` index is cheap and exact for low/medium card.
  T2: `set(100)`,
  // T3 = derived/faceted tier: a bloom_filter gives probabilistic pruning
  // without materializing a derived column (that heavier mechanism is deferred).
  T3: `bloom_filter(0.01)`,
};

/** Tiers that carry a scan-pruning skip index this executor can manage. */
const SKIP_INDEXED_TIERS: ReadonlySet<CardinalityTier> = new Set(["T2", "T3"]);

/** The key tier participates in ORDER BY — not alterable in place. */
const KEY_TIER: CardinalityTier = "T1";

export type DdlAction = "add_skip_index" | "drop_skip_index" | "noop" | "unsupported";

/** A fully-validated, ready-to-execute DDL plan for one tier move. */
export interface CardinalityDdlPlan {
  action: DdlAction;
  database: string;
  tableName: string;
  columnName: string;
  /** Deterministic skip-index name, e.g. `skp_card_service_name`. */
  indexName: string;
  /** ClickHouse index type expression (null for drop/noop/unsupported). */
  indexType: string | null;
  beforeTier: CardinalityTier;
  afterTier: CardinalityTier;
  /** Human/audit-facing summary of why this action was chosen. */
  reason: string;
  /** The exact DDL statements (in order) — empty for noop/unsupported. */
  statements: DdlStatement[];
}

/** One DDL statement plus its role in the guarded flow. */
export interface DdlStatement {
  kind:
    | "add_index"
    | "materialize_index_canary"
    | "materialize_index_full"
    | "drop_index";
  sql: string;
}

/** Deterministic, collision-safe skip-index name for a column. */
export function skipIndexName(columnName: string): string {
  return `skp_card_${columnName}`;
}

/** Validate that a value is a safe ClickHouse identifier (throws otherwise). */
export function assertIdentifier(value: string, label: string): void {
  if (!IDENTIFIER_RE.test(value)) {
    throw new Error(`Invalid ${label} identifier for DDL: ${JSON.stringify(value)}`);
  }
}

/** Validate a partition id token (throws otherwise). */
export function assertPartitionId(value: string): void {
  if (!PARTITION_ID_RE.test(value)) {
    throw new Error(`Invalid partition id for DDL: ${JSON.stringify(value)}`);
  }
}

/**
 * Build the ADD INDEX / MATERIALIZE INDEX (canary + full) SQL for a target tier.
 * `partitionId` is the canary partition (validated); when null the canary step
 * is omitted (empty table / no parts).
 */
export function buildAddIndexStatements(
  database: string,
  tableName: string,
  columnName: string,
  indexName: string,
  indexType: string,
  partitionId: string | null,
): DdlStatement[] {
  assertIdentifier(database, "database");
  assertIdentifier(tableName, "table");
  assertIdentifier(columnName, "column");
  assertIdentifier(indexName, "index");

  const fq = `${database}.${tableName}`;
  const stmts: DdlStatement[] = [
    {
      kind: "add_index",
      sql:
        `ALTER TABLE ${fq} ADD INDEX IF NOT EXISTS ${indexName} ` +
        `${columnName} TYPE ${indexType} GRANULARITY ${SKIP_INDEX_GRANULARITY}`,
    },
  ];

  if (partitionId) {
    assertPartitionId(partitionId);
    stmts.push({
      kind: "materialize_index_canary",
      sql:
        `ALTER TABLE ${fq} MATERIALIZE INDEX ${indexName} ` +
        `IN PARTITION ID '${partitionId}' SETTINGS mutations_sync = 1`,
    });
  }

  stmts.push({
    kind: "materialize_index_full",
    sql: `ALTER TABLE ${fq} MATERIALIZE INDEX ${indexName} SETTINGS mutations_sync = 1`,
  });

  return stmts;
}

/** Build the DROP INDEX SQL (rollback + intentional de-index). */
export function buildDropIndexStatement(
  database: string,
  tableName: string,
  indexName: string,
): DdlStatement {
  assertIdentifier(database, "database");
  assertIdentifier(tableName, "table");
  assertIdentifier(indexName, "index");
  return {
    kind: "drop_index",
    sql: `ALTER TABLE ${database}.${tableName} DROP INDEX IF EXISTS ${indexName}`,
  };
}

export interface DdlPlanInput {
  database: string;
  tableName: string;
  columnName: string;
  beforeTier: CardinalityTier | null;
  afterTier: CardinalityTier | null;
  /** Canary partition id (most recent part), or null when unknown/empty. */
  canaryPartitionId?: string | null;
}

/**
 * Plan the DDL for a tier move. Pure — computes statements but executes nothing.
 * The caller validates the catalog membership and feature flag before running.
 */
export function planTierMove(input: DdlPlanInput): CardinalityDdlPlan {
  const {
    database,
    tableName,
    columnName,
    beforeTier,
    afterTier,
    canaryPartitionId = null,
  } = input;

  assertIdentifier(database, "database");
  assertIdentifier(tableName, "table");
  assertIdentifier(columnName, "column");

  const indexName = skipIndexName(columnName);
  const base = {
    database,
    tableName,
    columnName,
    indexName,
    beforeTier: (beforeTier ?? "T4") as CardinalityTier,
    afterTier: (afterTier ?? "T4") as CardinalityTier,
  };

  if (!afterTier || !beforeTier) {
    return {
      ...base,
      action: "unsupported",
      indexType: null,
      reason: "Missing before/after tier — cannot plan a safe DDL move.",
      statements: [],
    };
  }

  if (afterTier === beforeTier) {
    return {
      ...base,
      action: "noop",
      indexType: null,
      reason: `No tier change (${beforeTier}=${afterTier}).`,
      statements: [],
    };
  }

  // Any move INTO the key tier requires an ORDER BY / sort-key change, which
  // ClickHouse cannot do in place without a full table rebuild. Refuse safely.
  if (afterTier === KEY_TIER || beforeTier === KEY_TIER) {
    return {
      ...base,
      action: "unsupported",
      indexType: null,
      reason:
        `Key-tier (T1) moves change the ORDER BY sort key and require an ` +
        `offline table rebuild — not applied by the guarded executor.`,
      statements: [],
    };
  }

  const targetIndexed = SKIP_INDEXED_TIERS.has(afterTier);
  const sourceIndexed = SKIP_INDEXED_TIERS.has(beforeTier);

  if (targetIndexed) {
    const indexType = TIER_INDEX_TYPE[afterTier] ?? null;
    if (!indexType) {
      return {
        ...base,
        action: "unsupported",
        indexType: null,
        reason: `No skip-index type mapped for target tier ${afterTier}.`,
        statements: [],
      };
    }
    return {
      ...base,
      action: "add_skip_index",
      indexType,
      reason:
        `Move ${beforeTier}→${afterTier}: add a ${indexType} skip index on ` +
        `${columnName} (canary partition first, then full materialize).`,
      statements: buildAddIndexStatements(
        database,
        tableName,
        columnName,
        indexName,
        indexType,
        canaryPartitionId,
      ),
    };
  }

  if (sourceIndexed) {
    return {
      ...base,
      action: "drop_skip_index",
      indexType: null,
      reason:
        `Move ${beforeTier}→${afterTier}: drop the ${columnName} skip index ` +
        `(reclaims index storage; a metadata-only DROP INDEX).`,
      statements: [buildDropIndexStatement(database, tableName, indexName)],
    };
  }

  // e.g. T4 → T5 (payload → sampled): no skip index on either side.
  return {
    ...base,
    action: "noop",
    indexType: null,
    reason:
      `Move ${beforeTier}→${afterTier} has no skip-index component — no DDL ` +
      `(sampling/ingest policy is handled by the agent dimension-policy wave).`,
    statements: [],
  };
}
