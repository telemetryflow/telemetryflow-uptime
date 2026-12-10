import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";

/**
 * Cross-table metric catalog helpers.
 *
 * Metric time-series live in many ClickHouse tables with heterogeneous schemas:
 *   - `metrics`               — OTLP: value, metric_type (Enum8), unit, metric_attributes, service_name
 *   - `db_clickhouse_metrics` — metric_value, metric_type (String), instance_id, host (no unit/labels)
 *   - `db_postgresql_metrics` — value, labels, instance_id (no metric_type/unit)
 *   - …20+ more `db_*` / `vm_metrics` / `kubernetes_metrics` / `prometheus_metrics`
 *
 * The metric-name list (`getMetricNames`) unions ALL of these, but the catalog
 * (cardinality + last value) and metadata (type + unit) queries historically
 * scanned only `metrics` — so every non-OTLP metric showed empty
 * Type/Unit/Cardinality/Last in the explorer datatable even though its graph
 * rendered fine. These helpers normalize each table into a common projection so
 * catalog/metadata cover every metric table.
 */

export interface MetricTableInfo {
  /** Fully-qualified `db.table`. */
  table: string;
  /** Column names present on the table. */
  cols: Set<string>;
}

// Same exclusion rules as MetricsClickHouseRepository.getMetricTables():
// skip rollups / MV inner tables / aggregate targets.
const EXCLUDE_LIKE = [
  ".inner\\_%",
  "mv\\_%",
  "%\\_1d",
  "%\\_1h",
  "%\\_1m",
  "%\\_5m",
  "%\\_15m",
  "%\\_6h",
  "%\\_target",
  "%\\_mv",
];

// Non-metric tables that happen to carry a metric_name column.
const EXCLUDE_IN = [
  "exemplars",
  "exemplars_15m",
  "exemplars_1h",
  "exemplars_5m",
  "signal_correlations",
  "anomaly_baselines",
  "anomaly_events",
];

// Candidate columns (in priority order) that together identify a distinct
// series for cardinality counting.
const CARDINALITY_DIMS = [
  "metric_attributes",
  "labels",
  "service_name",
  "instance_id",
  "host",
  "cluster_name",
];

const TABLE_CACHE_TTL_MS = 5 * 60_000;
let cache: { at: number; db: string; tables: MetricTableInfo[] } | null = null;

/**
 * Catalog rollup routing. The highest-volume metric tables have a 5m rollup
 * (implicit-storage AggregatingMergeTree) keyed by (organization_id, metric_name,
 * <cardDim>, five_minutes). Sourcing the catalog from the rollup instead of the
 * raw table keeps the per-metric aggregation cheap and bounded as the window
 * widens (raw scans grow linearly; rollup rows are ~1 per series per 5 min).
 *
 * basename (no db prefix) → rollup spec. A table not listed falls back to a raw
 * per-sample scan (fine for the small / zero-volume tables).
 *   - typeCol: column holding metric type on the rollup ('' projected if absent)
 *   - cardDim: the series-identifying column counted for cardinality
 *   - hasServiceName: rollup carries service_name (for the serviceName filter)
 */
const ROLLUP_MAP: Record<
  string,
  { rollup: string; typeCol?: string; cardDim: string; hasServiceName: boolean }
> = {
  metrics: {
    rollup: "metrics_5m",
    typeCol: "metric_type",
    cardDim: "service_name",
    hasServiceName: true,
  },
  db_postgresql_metrics: {
    rollup: "db_postgresql_metrics_5m",
    cardDim: "instance_id",
    hasServiceName: false,
  },
  db_clickhouse_metrics: {
    rollup: "db_clickhouse_metrics_5m",
    typeCol: "metric_type",
    cardDim: "instance_id",
    hasServiceName: false,
  },
};

/**
 * Discover every queryable metric table and its columns (cached 5 min).
 * Only tables carrying `metric_name`, `organization_id`, and `timestamp`
 * are returned, since the shared WHERE clause filters on org + time.
 */
export async function discoverMetricTables(
  clickhouse: ClickHouseService,
  nowMs: number,
): Promise<MetricTableInfo[]> {
  const db = clickhouse.getDatabase();
  if (cache && cache.db === db && nowMs - cache.at < TABLE_CACHE_TTL_MS) {
    return cache.tables;
  }

  const notLike = EXCLUDE_LIKE.map((p) => `AND table NOT LIKE '${p}'`).join(
    "\n            ",
  );
  const notIn = EXCLUDE_IN.map((t) => `'${t}'`).join(", ");

  const result = await clickhouse.getClient().query({
    query: `
      SELECT table, groupArray(name) AS cols
      FROM system.columns
      WHERE database = {db:String}
        AND table IN (
          SELECT DISTINCT table
          FROM system.columns
          WHERE database = {db:String}
            AND name = 'metric_name'
            ${notLike}
            AND table NOT IN (${notIn})
        )
      GROUP BY table
      ORDER BY table
    `,
    query_params: { db },
    format: "JSONEachRow",
  });

  const rows = (await result.json()) as Array<{
    table: string;
    cols: string[];
  }>;
  const tables = rows
    .map((r) => ({ table: `${db}.${r.table}`, cols: new Set(r.cols) }))
    .filter(
      (t) =>
        t.cols.has("metric_name") &&
        t.cols.has("organization_id") &&
        t.cols.has("timestamp"),
    );

  cache = { at: nowMs, db, tables };
  return tables;
}

/**
 * Build a `UNION ALL` of normalized per-table subqueries, each projecting the
 * common shape `(metric_name, mtype, unit, val, ts, cardkey)`. Missing columns
 * degrade gracefully to empty string / 0 so heterogeneous schemas unify.
 *
 * A table with a catalog rollup (see ROLLUP_MAP) is sourced from its 5m rollup
 * — one pre-aggregated row per (metric_name, series, 5-min bucket) via
 * `avgMerge` — so the scan stays cheap as the window widens. Every other table
 * keeps the raw per-sample projection (fine for the small / zero-volume tables).
 *
 * `rawWhere` filters raw tables (references `timestamp`); `rollupWhere` filters
 * rollups (references `five_minutes`). Both must use only columns present on
 * their targets (organization_id, the time column, metric_name, and — when the
 * serviceName filter is active — service_name) and `{param}` placeholders the
 * caller supplies in query_params.
 */
export function buildNormalizedMetricUnion(
  tables: MetricTableInfo[],
  rawWhere: string,
  rollupWhere: string,
): string {
  return tables
    .map(({ table, cols }) => {
      const basename = table.includes(".")
        ? table.slice(table.indexOf(".") + 1)
        : table;
      const dbPrefix = table.includes(".")
        ? table.slice(0, table.indexOf("."))
        : "";
      const rollup = ROLLUP_MAP[basename];

      if (rollup) {
        // Rollup-sourced: one row per (metric_name, cardDim, five_minutes).
        const qualifiedRollup = dbPrefix
          ? `${dbPrefix}.${rollup.rollup}`
          : rollup.rollup;
        const mtype = rollup.typeCol ? `toString(${rollup.typeCol})` : "''";
        const groupExtra = rollup.typeCol ? `, ${rollup.typeCol}` : "";
        // `five_minutes` is DateTime (sec precision); cast to DateTime64(3) so the
        // outer `toUnixTimestamp64Milli(ts)` trend expression does not hit
        // Code 43 ILLEGAL_TYPE (it only accepts DateTime64, like the raw path's
        // DateTime64(3) `timestamp`).
        return `SELECT
          metric_name,
          ${mtype} AS mtype,
          '' AS unit,
          avgMerge(avg_value) AS val,
          toDateTime64(five_minutes, 3) AS ts,
          toString(${rollup.cardDim}) AS cardkey
        FROM ${qualifiedRollup}
        WHERE ${rollupWhere}
        GROUP BY metric_name, five_minutes, ${rollup.cardDim}${groupExtra}`;
      }

      const has = (c: string) => cols.has(c);
      const mtype = has("metric_type") ? "toString(metric_type)" : "''";
      const unit = has("unit") ? "unit" : "''";
      const val = has("metric_value")
        ? "toFloat64(metric_value)"
        : has("value")
          ? "toFloat64(value)"
          : "toFloat64(0)";
      const dims = CARDINALITY_DIMS.filter(has).map((c) => `toString(${c})`);
      const cardkey = dims.length
        ? `arrayStringConcat([${dims.join(", ")}], '|')`
        : "''";

      return `SELECT
          metric_name,
          ${mtype} AS mtype,
          ${unit} AS unit,
          ${val} AS val,
          timestamp AS ts,
          ${cardkey} AS cardkey
        FROM ${table}
        WHERE ${rawWhere}`;
    })
    .join("\n      UNION ALL\n      ");
}

/** Does this fully-qualified table have a catalog rollup? */
export function hasRollup(table: string): boolean {
  const basename = table.includes(".")
    ? table.slice(table.indexOf(".") + 1)
    : table;
  return basename in ROLLUP_MAP;
}

/** Rollup spec for a fully-qualified table, or undefined. */
export function rollupFor(
  table: string,
): { rollup: string; typeCol?: string; cardDim: string; hasServiceName: boolean } | undefined {
  const basename = table.includes(".")
    ? table.slice(table.indexOf(".") + 1)
    : table;
  return ROLLUP_MAP[basename];
}

/**
 * Normalize a metric_type value (Enum8 label, numeric code, or raw string) to a
 * canonical lowercase type name. Returns "" when the source has no type so the
 * UI can render an explicit "unknown" rather than a misleading default.
 */
export function normalizeMetricType(type: number | string): string {
  const s = String(type ?? "").toLowerCase();
  if (
    s === "gauge" ||
    s === "counter" ||
    s === "histogram" ||
    s === "summary"
  ) {
    return s;
  }
  const byCode: Record<number, string> = {
    1: "gauge",
    2: "counter",
    3: "histogram",
    4: "summary",
  };
  return byCode[Number(type)] || "";
}
