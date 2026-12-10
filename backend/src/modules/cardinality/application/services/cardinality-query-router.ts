/**
 * Cardinality Wave 5 — flag-gated query-router tier mapping (pure, no I/O).
 *
 * Opt-in predicate rewriting for the derived (T3) and payload (T4) tiers. When
 * a query filters on a column that has been demoted to a derived facet (T3) or
 * to raw payload (T4), the raw column may be unindexed or absent, so a naive
 * `WHERE col = x` scans everything. This router rewrites such predicates to hit
 * the derived facet / payload-extraction expression instead, preserving results
 * while restoring pruning.
 *
 * SAFETY: this is entirely BEHIND A FEATURE FLAG (default OFF). With the flag
 * off `rewritePredicates()` returns the input predicates untouched and reports
 * `enabled: false` — ZERO behavior change. Nothing here executes SQL; it only
 * transforms a structured predicate list that a caller may opt to apply.
 *
 * The flag is read from config as `CARDINALITY_QUERY_ROUTER_ENABLED`
 * (default `false`).
 */

import type { CardinalityTier } from "../../domain/repositories/ICardinalityReadRepository";

/** Env var name for the query-router feature flag. */
export const QUERY_ROUTER_FLAG_ENV = "CARDINALITY_QUERY_ROUTER_ENABLED";

/** Tier mapping entry: which tier a column currently lives in + how to reach it. */
export interface ColumnTierMapping {
  columnName: string;
  tier: CardinalityTier;
  /**
   * For T3: the derived facet column that carries the pruned, low-card value.
   * For T4: the payload-extraction expression (e.g. a Map/JSON accessor).
   * Null when no rewrite target is known (predicate is left untouched).
   */
  routedExpression: string | null;
}

/** A structured predicate the router may rewrite (never raw SQL text). */
export interface QueryPredicate {
  columnName: string;
  operator: "=" | "!=" | "IN" | "NOT IN";
  /** Bound param placeholder name (values are ALWAYS bound, never inlined). */
  paramName: string;
}

/** A predicate after routing: `expression <op> {param}` ready for binding. */
export interface RoutedPredicate {
  /** The left-hand expression to filter on (column or routed expression). */
  expression: string;
  operator: QueryPredicate["operator"];
  paramName: string;
  /** True when this predicate was rewritten away from the raw column. */
  rewritten: boolean;
}

export interface RewriteResult {
  enabled: boolean;
  predicates: RoutedPredicate[];
  /** Count of predicates actually rewritten (0 when flag off). */
  rewrittenCount: number;
}

/** Tiers that the router rewrites (derived + payload). */
const ROUTABLE_TIERS: ReadonlySet<CardinalityTier> = new Set(["T3", "T4"]);

/** Parse a flag value from config (string/number/boolean) → boolean. */
export function parseFlag(value: unknown): boolean {
  if (value === true) return true;
  const s = String(value ?? "").trim().toLowerCase();
  return s === "1" || s === "true" || s === "yes" || s === "on";
}

/**
 * Rewrite predicates for T3/T4 columns using the tier mapping. Pure and
 * deterministic. When `enabled` is false every predicate passes through with
 * its raw column and `rewritten: false` (no behavior change).
 */
export function rewritePredicates(
  predicates: readonly QueryPredicate[],
  mappings: readonly ColumnTierMapping[],
  enabled: boolean,
): RewriteResult {
  const byColumn = new Map<string, ColumnTierMapping>();
  for (const m of mappings) {
    byColumn.set(m.columnName, m);
  }

  const routed: RoutedPredicate[] = predicates.map((p) => {
    const mapping = byColumn.get(p.columnName);
    const shouldRewrite =
      enabled &&
      mapping != null &&
      ROUTABLE_TIERS.has(mapping.tier) &&
      typeof mapping.routedExpression === "string" &&
      mapping.routedExpression.length > 0;

    if (!shouldRewrite || !mapping || !mapping.routedExpression) {
      return {
        expression: p.columnName,
        operator: p.operator,
        paramName: p.paramName,
        rewritten: false,
      };
    }
    return {
      expression: mapping.routedExpression,
      operator: p.operator,
      paramName: p.paramName,
      rewritten: true,
    };
  });

  return {
    enabled,
    predicates: routed,
    rewrittenCount: routed.filter((r) => r.rewritten).length,
  };
}
