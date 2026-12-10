/**
 * Cardinality Wave 2 — filter-usage query builders (pure, framework-free).
 *
 * PRIVACY DERIVATION (Audy-gated — column statistics ONLY):
 * ---------------------------------------------------------------------------
 * The miner reads ClickHouse `system.query_log` transiently to DERIVE, per
 * (organization × table × column), how often a column appears in a query
 * predicate and how selective those queries were. It then persists ONLY the
 * aggregated column-level counters (`filter_query_count`, `avg_selectivity_est`,
 * `p95_scan_rows`). It NEVER persists raw SQL text, bind values, user
 * identifiers, or full query strings:
 *
 *   - The raw `query` text and `where` substring are evaluated INSIDE
 *     ClickHouse (transient) and are discarded — they never leave the CH
 *     server and are never written to `filter_usage_stats`.
 *   - Column names are taken from ClickHouse's own analyzed `columns` array
 *     (fully-qualified `db.table.column`), intersected with a case-insensitive
 *     presence check of the column token in the `WHERE`/`PREWHERE` region of
 *     the query, so only predicate columns are counted.
 *   - Org attribution uses the org filter the query already carried
 *     (`position(query, <orgId>) > 0`) — a boolean presence test, not storage
 *     of the query. TFO = single org (TDID); multi-org whitelabels loop per
 *     resolved org. The resolved org is server-side, never client-supplied.
 * ---------------------------------------------------------------------------
 */

/** One aggregated column-usage row as returned by ClickHouse. */
export interface FilterUsageRawRow {
  column_name: string;
  filter_query_count: string; // UInt64 arrives as string over JSONEachRow
  avg_selectivity_est: number | null;
  p95_scan_rows: string; // UInt64 as string
}

/** Column-level record persisted to `filter_usage_stats` (no query text). */
export interface FilterUsageRecord {
  organization_id: string;
  table_name: string;
  column_name: string;
  interval_start: string; // ISO-8601, DateTime64(3)
  filter_query_count: number;
  avg_selectivity_est: number;
  p95_scan_rows: number;
}

/** Bind params for {@link buildFilterUsageQuery}. */
export interface FilterUsageQueryParams {
  from: string; // ISO-8601 inclusive lower bound (interval start)
  to: string; // ISO-8601 exclusive upper bound (interval end)
  orgId: string; // resolved organization UUID (server-side)
  tableFqn: string; // `${database}.${table}` for has(tables, ...)
  tablePrefix: string; // `${database}.${table}.` for column ownership
  stripPrefix: string; // regex anchored prefix to strip → bare column name
}

/**
 * Build the params for mining one (org, table) over one interval.
 * `database`/`table` are validated by the caller against the registered
 * catalog, so they are safe to compose into bind-param VALUES (not SQL body).
 */
export function buildFilterUsageParams(
  database: string,
  table: string,
  orgId: string,
  from: string,
  to: string,
): FilterUsageQueryParams {
  // Escape regex metacharacters in the prefix so a literal `.` matches a dot.
  const escaped = `${database}.${table}.`.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return {
    from,
    to,
    orgId,
    tableFqn: `${database}.${table}`,
    tablePrefix: `${database}.${table}.`,
    stripPrefix: `^${escaped}`,
  };
}

/**
 * The mining SQL. Reads `system.query_log` transiently and returns aggregated
 * per-column counters only. All dynamic values are bound via `query_params`.
 *
 * ClickHouse gotchas honoured: `parseDateTime64BestEffort({p:String},3)` for
 * DateTime64 params; no `JSONExtract*` (uses the analyzed `columns` array);
 * quantile cast to UInt64 for `p95_scan_rows`.
 */
export function buildFilterUsageQuery(): string {
  return `
    WITH src AS (
      SELECT
        query,
        read_rows,
        result_rows,
        arrayFilter(c -> startsWith(c, {tablePrefix:String}), columns) AS tcols
      FROM system.query_log
      WHERE type = 'QueryFinish'
        AND query_kind = 'Select'
        AND event_time >= parseDateTime64BestEffort({from:String}, 3)
        AND event_time <  parseDateTime64BestEffort({to:String}, 3)
        AND has(tables, {tableFqn:String})
        AND position(query, {orgId:String}) > 0
        AND length(columns) > 0
    ),
    wf AS (
      SELECT
        read_rows,
        result_rows,
        tcols,
        if(
          positionCaseInsensitive(query, 'where') > 0,
          lower(substring(query, positionCaseInsensitive(query, 'where'))),
          ''
        ) AS where_txt
      FROM src
    ),
    exploded AS (
      SELECT
        replaceRegexpOne(arrayJoin(tcols), {stripPrefix:String}, '') AS column_name,
        read_rows,
        result_rows,
        where_txt
      FROM wf
    )
    SELECT
      column_name,
      count() AS filter_query_count,
      avgIf(result_rows / read_rows, read_rows > 0) AS avg_selectivity_est,
      toUInt64(round(quantile(0.95)(read_rows))) AS p95_scan_rows
    FROM exploded
    WHERE where_txt != ''
      AND position(where_txt, lower(column_name)) > 0
      AND column_name != ''
    GROUP BY column_name
    ORDER BY filter_query_count DESC
  `;
}

/** Map raw CH rows to persistable records for a given org/table/interval. */
export function mapRowsToRecords(
  rows: FilterUsageRawRow[],
  organizationId: string,
  tableName: string,
  intervalStart: string,
): FilterUsageRecord[] {
  return rows.map((r) => ({
    organization_id: organizationId,
    table_name: tableName,
    column_name: r.column_name,
    interval_start: intervalStart,
    filter_query_count: Number.parseInt(r.filter_query_count, 10) || 0,
    avg_selectivity_est:
      r.avg_selectivity_est === null || Number.isNaN(r.avg_selectivity_est)
        ? 0
        : r.avg_selectivity_est,
    p95_scan_rows: Number.parseInt(r.p95_scan_rows, 10) || 0,
  }));
}

/**
 * Compute the [from, to) window and the interval_start bucket for the last
 * fully-elapsed hour relative to `now`. Immutable — returns fresh strings.
 */
export function previousHourWindow(now: Date): {
  from: string;
  to: string;
  intervalStart: string;
} {
  const to = new Date(now);
  to.setUTCMinutes(0, 0, 0); // top of the current hour = exclusive upper bound
  const from = new Date(to);
  from.setUTCHours(from.getUTCHours() - 1);
  return {
    from: from.toISOString(),
    to: to.toISOString(),
    intervalStart: from.toISOString(),
  };
}
