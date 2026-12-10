/**
 * Cardinality Wave 1 — column-cardinality profiler query helpers (pure, no I/O).
 *
 * Builds the ClickHouse query that estimates per-column uniqueness
 * (`uniqHLL12`) + non-empty ratio over a recent window for ONE org × signal
 * table, in a SINGLE table scan (one `uniqHLL12`/`countIf` pair per column).
 *
 * Identifier safety: ClickHouse cannot bind table/column IDENTIFIERS as query
 * params, so names (which originate from our own `obs_catalog_*` catalog) are
 * strictly whitelisted to `[A-Za-z_][A-Za-z0-9_]*` and backtick-quoted. The
 * org value IS bound as a String param. Time window uses `now64(3)` (never
 * `now()`, which silently prunes all DateTime64 parts → 0 rows).
 */
import type { CardinalityTier } from "../../domain/repositories/ICardinalityReadRepository";
import { LOW_CARD_MAX, HIGH_CARD_MIN } from "./cardinality-recommendation";

const IDENT = /^[A-Za-z_][A-Za-z0-9_]*$/;

/** Upper bound on the profiler lookback window (days) to cap scan cost. */
const MAX_WINDOW_DAYS = 90;

/** Returns the identifier if it is a safe bare SQL identifier, else null. */
export function sanitizeIdent(name: string): string | null {
  return IDENT.test(name) ? name : null;
}

/** One profiled column's result, parsed from the single result row. */
export interface ColumnProfile {
  columnName: string;
  uniqEstimate: number;
  nonNullRatio: number;
}

/** A persisted `cardinality_profiles` row. */
export interface CardinalityProfileRecord {
  organization_id: string;
  table_name: string;
  column_name: string;
  ts: string; // ClickHouse DateTime64(3) string
  uniq_estimate: number;
  growth_pct_7d: number;
  non_null_ratio: number;
  tier: string;
}

/**
 * Map a uniqueness estimate to a storage tier. Aligned with the recommendation
 * thresholds (LOW_CARD_MAX / HIGH_CARD_MIN); the T2/T3 split at 10k is the
 * indexed-dimension midpoint.
 */
export function tierForUniq(uniq: number): CardinalityTier {
  if (uniq >= HIGH_CARD_MIN) return "T1";
  if (uniq >= 10_000) return "T2";
  if (uniq > LOW_CARD_MAX) return "T3";
  return "T4";
}

/**
 * Build the single-scan profile query for one table + its candidate columns.
 * Returns the SQL plus the ordered column list (index i ↔ `uniq_i`/`nn_i`).
 * Columns that fail the identifier whitelist are dropped.
 */
export function buildProfileQuery(
  database: string,
  table: string,
  columns: string[],
  windowDays: number,
): { query: string; columns: string[] } | null {
  const safeDatabase = sanitizeIdent(database);
  if (!safeDatabase) return null;
  const safeTable = sanitizeIdent(table);
  if (!safeTable) return null;
  const cols = columns
    .map((c) => sanitizeIdent(c))
    .filter((c): c is string => c !== null);
  if (cols.length === 0) return null;

  // Clamp the window to a sane maximum so a very large windowDays cannot force a
  // full-table scan (lower bound 1, upper bound MAX_WINDOW_DAYS).
  const days = Math.min(MAX_WINDOW_DAYS, Math.max(1, Math.floor(windowDays)));
  const selects = cols
    .map(
      (c, i) =>
        `uniqHLL12(\`${c}\`) AS uniq_${i}, countIf(toString(\`${c}\`) != '') AS nn_${i}`,
    )
    .join(",\n        ");

  const query = `
      SELECT
        ${selects},
        count() AS total
      FROM ${safeDatabase}.${safeTable}
      WHERE toString(organization_id) = {orgId:String}
        AND timestamp >= now64(3) - INTERVAL ${days} DAY
  `;
  return { query, columns: cols };
}

/** Parse the single aggregate row into per-column profiles. */
export function parseProfileRow(
  row: Record<string, unknown>,
  columns: string[],
): ColumnProfile[] {
  const total = Number(row.total ?? 0) || 0;
  return columns.map((columnName, i) => {
    const uniqEstimate = Number(row[`uniq_${i}`] ?? 0) || 0;
    const nonNull = Number(row[`nn_${i}`] ?? 0) || 0;
    const nonNullRatio = total > 0 ? Number((nonNull / total).toFixed(4)) : 0;
    return { columnName, uniqEstimate, nonNullRatio };
  });
}

/** Format a Date as a ClickHouse DateTime64(3) string (UTC). */
export function toClickHouseTs(d: Date): string {
  return d.toISOString().replace("T", " ").replace("Z", "");
}
