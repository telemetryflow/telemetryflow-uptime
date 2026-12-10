import { Injectable, Logger } from "@nestjs/common";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import { IQANRepository, QANListParams, QANListResult } from "../../../domain/repositories/IQueryAnalyticsRepository";
import { QANQuery, QANQueryExample, QANQueryTable, QANTimeBucket, QANFilterGroup, QANFilterValue } from "../../../shared/types";

/**
 * Allowlist of columns that may appear in an ORDER BY clause. `sort` arrives
 * as raw user input (no DTO enum), so it MUST be validated against this set
 * before interpolation — never interpolated directly (SQL injection). The set
 * is the union of the selectable aliases used across the per-engine SELECTs.
 */
const QAN_SORTABLE_COLUMNS: ReadonlySet<string> = new Set<string>([
  "query_id",
  "fingerprint",
  "schema_name",
  "calls",
  "total_time_us",
  // MySQL-family aliases
  "avg_time",
  "max_time",
  "p50_time",
  "p95_time",
  "p99_time",
  // ClickHouse / PostgreSQL aliases
  "avg_time_us",
  "max_time_us",
  "p50_time_us",
  "p95_time_us",
  "p99_time_us",
  "rows_sent",
  "rows_examined",
  "rows_affected",
  "tmp_tables",
  "tmp_disk_tables",
  "no_index_used_count",
  "first_seen",
  "last_seen",
]);
const QAN_DEFAULT_SORT_COLUMN = "total_time_us";

/** Validate a free-text sort column against the allowlist (safe default otherwise). */
function safeSortColumn(sort: string | undefined): string {
  return sort && QAN_SORTABLE_COLUMNS.has(sort) ? sort : QAN_DEFAULT_SORT_COLUMN;
}

/** Normalize sort direction to a literal ASC/DESC — never interpolate raw input. */
function safeSortOrder(order: string | undefined): "ASC" | "DESC" {
  return String(order).toUpperCase() === "ASC" ? "ASC" : "DESC";
}

const ENGINE_TABLE_MAP: Record<string, string> = {
  mysql: "db_mysql_queries",
  mariadb: "db_mysql_queries",
  percona: "db_mysql_queries",
  postgresql: "db_postgresql_queries",
  clickhouse: "db_clickhouse_queries",
};

/**
 * Maps agent_type values (written by TFO-Agent QAN exporters) to engine
 * names used by the read-side UI. The qan_metrics table stores agent_type
 * values like "qan-postgresql-pgstatements", "qan-mysql-perfschema", etc.
 */
const AGENT_TYPE_TO_ENGINE: Record<string, string> = {
  "qan-postgresql-pgstatements": "postgresql",
  "qan-mysql-perfschema": "mysql",
  "qan-mysql-slowlog": "mysql",
  "qan-mongodb-profiler": "mongodb",
  "qan-mongodb-mongolog": "mongodb",
  "qan-mssql-querystats": "mssql",
  "qan-mssql-querystore": "mssql",
  "qan-cockroachdb-stmtstats": "cockroachdb",
  "qan-timescaledb-pgstatements": "timescaledb",
  "qan-rds-postgresql-pgstatements": "rds_postgresql",
  "qan-aurora-pi": "aurora",
  "qan-clickhouse-querylog": "clickhouse",
  "qan-clickhouse-systemlog": "clickhouse",
};

/**
 * Returns the engine name for a given agent_type, or the raw agent_type
 * if no mapping exists (so new agent types are still visible).
 */
function agentTypeToEngine(agentType: string): string {
  return AGENT_TYPE_TO_ENGINE[agentType] ?? agentType;
}

/**
 * Reverse map: all agent_type values that feed a given UI engine name.
 * Used to SCOPE detail/examples/sparkline reads to the exact engine of the
 * clicked row — prevents cross-DBMS merges when identical SQL text on
 * different engines (or the same database_name on different RDBMS types)
 * produces the same query_id.
 */
function engineAgentTypes(engine?: string): string[] | null {
  if (!engine) return null;
  const types = Object.entries(AGENT_TYPE_TO_ENGINE)
    .filter(([, eng]) => eng === engine)
    .map(([at]) => at);
  // Unmapped engine name: match raw agent_type directly (agentTypeToEngine
  // falls back to the raw value, so round-trips).
  return types.length > 0 ? types : [engine];
}

@Injectable()
export class QANClickHouseRepository implements IQANRepository {
  private readonly logger = new Logger(QANClickHouseRepository.name);

  constructor(private readonly clickhouse: ClickHouseService) {}

  private db(): string {
    return this.clickhouse.getDatabase();
  }

  private q(table: string): string {
    return `${this.db()}.${table}`;
  }

  private tableForEngine(engine?: string): string {
    if (!engine) return "db_mysql_queries";
    return ENGINE_TABLE_MAP[engine] ?? "db_mysql_queries";
  }

  async listQueries(params: QANListParams): Promise<QANListResult> {
    const {
      organizationId,
      instanceId,
      engine,
      engines,
      schema,
      schemas,
      queryKinds,
      user,
      queryKind,
      search,
      minDurationMs,
      sort = "total_time_us",
      order = "DESC",
      page = 1,
      pageSize = 50,
      from,
      to,
    } = params;

    const table = this.tableForEngine(engine);
    const isClickHouse = engine === "clickhouse";
    const isMySqlFamily = !engine || engine === "mysql" || engine === "mariadb" || engine === "percona";
    const offset = (page - 1) * pageSize;

    const where: string[] = [
      `organization_id = {organizationId:String}`,
    ];
    const qp: Record<string, unknown> = { organizationId };

    if (instanceId) {
      where.push(`instance_id = {instanceId:String}`);
      qp.instanceId = instanceId;
    }
    if (from) {
      where.push(`timestamp >= parseDateTime64BestEffort({fromTime:String}, 3)`);
      qp.fromTime = from;
    }
    if (to) {
      where.push(`timestamp <= parseDateTime64BestEffort({toTime:String}, 3)`);
      qp.toTime = to;
    }
    if (schema) {
      if (isMySqlFamily) {
        where.push(`schema_name = {schema:String}`);
      } else if (isClickHouse) {
        // ClickHouse queries have no schema column - skip
      } else {
        where.push(`dbname = {schema:String}`);
      }
      qp.schema = schema;
    }
    if (schemas && schemas.length) {
      qp.schemas = schemas;
      if (isMySqlFamily) {
        where.push(`schema_name IN {schemas:Array(String)}`);
      } else if (!isClickHouse) {
        where.push(`dbname IN {schemas:Array(String)}`);
      }
    }
    if (queryKinds && queryKinds.length && isClickHouse) {
      qp.queryKinds = queryKinds;
      where.push(`query_kind IN {queryKinds:Array(String)}`);
    }
    if (queryKind && isClickHouse) {
      where.push(`query_kind = {queryKind:String}`);
      qp.queryKind = queryKind;
    }
    if (search) {
      qp.search = search;
      if (isMySqlFamily) {
        where.push(`(positionCaseInsensitive(digest_text, {search:String}) > 0 OR positionCaseInsensitive(schema_name, {search:String}) > 0)`);
      } else if (isClickHouse) {
        where.push(`positionCaseInsensitive(query_fingerprint, {search:String}) > 0`);
      } else {
        where.push(`(positionCaseInsensitive(fingerprint, {search:String}) > 0 OR positionCaseInsensitive(dbname, {search:String}) > 0)`);
      }
    }
    if (minDurationMs) {
      if (isClickHouse) {
        where.push(`avg(query_duration_ms) > {minDurationMs:Float64}`);
      } else if (!isMySqlFamily) {
        where.push(`avg(mean_exec_time_ms) > {minDurationMs:Float64}`);
      } else {
        where.push(`avg_time_us > {minDurationUs:UInt64}`);
        qp.minDurationUs = minDurationMs * 1000;
      }
    }

    let selectFields: string;
    let groupBy: string;

    if (isMySqlFamily) {
      selectFields = `
        digest AS query_id,
        digest_text AS fingerprint,
        schema_name,
        sum(calls) AS calls,
        sum(total_time_us) AS total_time_us,
        avg(avg_time_us) AS avg_time,
        max(max_time_us) AS max_time,
        quantile(0.5)(avg_time_us) AS p50_time,
        quantile(0.95)(avg_time_us) AS p95_time,
        quantile(0.99)(avg_time_us) AS p99_time,
        sum(rows_sent) AS rows_sent,
        sum(rows_examined) AS rows_examined,
        sum(rows_affected) AS rows_affected,
        sum(tmp_tables) AS tmp_tables,
        sum(tmp_disk_tables) AS tmp_disk_tables,
        sum(no_index_used) AS no_index_used_count,
        min(timestamp) AS first_seen,
        max(timestamp) AS last_seen`;
      groupBy = "digest, digest_text, schema_name";
    } else if (isClickHouse) {
      selectFields = `
        query_fingerprint AS query_id,
        query_fingerprint AS fingerprint,
        '' AS schema_name,
        count() AS calls,
        sum(query_duration_ms) * 1000 AS total_time_us,
        avg(query_duration_ms) * 1000 AS avg_time_us,
        max(query_duration_ms) * 1000 AS max_time_us,
        quantile(0.5)(query_duration_ms) * 1000 AS p50_time_us,
        quantile(0.95)(query_duration_ms) * 1000 AS p95_time_us,
        quantile(0.99)(query_duration_ms) * 1000 AS p99_time_us,
        sum(read_rows) AS rows_sent,
        sum(read_rows) AS rows_examined,
        0 AS rows_affected,
        0 AS tmp_tables,
        0 AS tmp_disk_tables,
        0 AS no_index_used_count,
        min(timestamp) AS first_seen,
        max(timestamp) AS last_seen`;
      groupBy = "query_fingerprint";
    } else {
      // PostgreSQL
      selectFields = `
        toString(queryid) AS query_id,
        fingerprint,
        dbname AS schema_name,
        sum(calls) AS calls,
        sum(total_exec_time_ms) * 1000 AS total_time_us,
        avg(mean_exec_time_ms) * 1000 AS avg_time_us,
        max(max_exec_time_ms) * 1000 AS max_time_us,
        quantile(0.5)(mean_exec_time_ms) * 1000 AS p50_time_us,
        quantile(0.95)(mean_exec_time_ms) * 1000 AS p95_time_us,
        quantile(0.99)(mean_exec_time_ms) * 1000 AS p99_time_us,
        sum(rows) AS rows_sent,
        sum(rows) AS rows_examined,
        0 AS rows_affected,
        0 AS tmp_tables,
        0 AS tmp_disk_tables,
        0 AS no_index_used_count,
        min(timestamp) AS first_seen,
        max(timestamp) AS last_seen`;
      groupBy = "queryid, fingerprint, dbname";
    }

    // SECURITY (H14): `sort`/`order` are raw user input — validate against an
    // allowlist / literal set before interpolating into ORDER BY (no binding
    // exists for identifiers in ClickHouse). Applies to all engine paths.
    const sortCol = safeSortColumn(sort);
    const safeOrder = safeSortOrder(order);

    const countQuery = `
      SELECT count(DISTINCT ${isMySqlFamily ? "digest" : isClickHouse ? "query_fingerprint" : "queryid"}) AS total
      FROM ${this.q(table)}
      WHERE ${where.join(" AND ")}`;

    const countResult = await this.clickhouse.getClient().query({
      query: countQuery,
      query_params: qp,
      format: "JSONEachRow",
    });
    const countRows = (await countResult.json()) as any[];
    const total = Number(countRows[0]?.total ?? 0);

    const dataQuery = `
      SELECT ${selectFields}
      FROM ${this.q(table)}
      WHERE ${where.join(" AND ")}
      GROUP BY ${groupBy}
      ORDER BY ${sortCol} ${safeOrder}
      LIMIT {limit:UInt32} OFFSET {offset:UInt32}`;

    qp.limit = pageSize;
    qp.offset = offset;

    const result = await this.clickhouse.getClient().query({
      query: dataQuery,
      query_params: qp,
      format: "JSONEachRow",
    });

    const rows = (await result.json()) as any[];
    const queries: QANQuery[] = rows.map((r) => ({
      queryId: r.query_id ?? "",
      fingerprint: r.fingerprint ?? "",
      schema: r.schema_name ?? "",
      engine: (engine ?? "mysql") as QANQuery["engine"],
      calls: Number(r.calls ?? 0),
      totalDurationMs: Number(r.total_time_us ?? 0) / 1000,
      avgDurationMs: Number(r.avg_time ?? r.avg_time_us ?? 0) / 1000,
      maxDurationMs: Number(r.max_time ?? r.max_time_us ?? 0) / 1000,
      p50DurationMs: Number(r.p50_time ?? r.p50_time_us ?? 0) / 1000,
      p95DurationMs: Number(r.p95_time ?? r.p95_time_us ?? 0) / 1000,
      p99DurationMs: Number(r.p99_time ?? r.p99_time_us ?? 0) / 1000,
      rowsExamined: Number(r.rows_examined ?? 0),
      rowsSent: Number(r.rows_sent ?? 0),
      rowsAffected: Number(r.rows_affected ?? 0),
      tmpTables: Number(r.tmp_tables ?? 0),
      tmpDiskTables: Number(r.tmp_disk_tables ?? 0),
      noIndexUsed: Number(r.no_index_used_count ?? 0) > 0,
      firstSeen: r.first_seen ?? "",
      lastSeen: r.last_seen ?? "",
      loadSparkline: [],
    }));

    // Compute total load + total calls for ratio calculations
    const totalLoadMs = queries.reduce((s, q) => s + q.totalDurationMs, 0);
    const totalCallsSum = queries.reduce((s, q) => s + q.calls, 0);

    for (const q of queries) {
      q.loadPercentage = totalLoadMs > 0 ? Math.round((q.totalDurationMs / totalLoadMs) * 10000) / 100 : 0;
      q.queryRatio = totalCallsSum > 0 ? Math.round((q.calls / totalCallsSum) * 10000) / 100 : 0;
    }

    // Batch fetch sparklines for the page's queries
    if (queries.length > 0 && from && to) {
      try {
        const sparklines = await this.getBatchSparklines(
          organizationId,
          instanceId,
          engine,
          queries.map((q) => q.queryId),
          from,
          to,
          20,
          where,
          qp,
          isMySqlFamily,
          isClickHouse,
        );
        for (const q of queries) {
          q.loadSparkline = sparklines.get(q.queryId) ?? [];
        }
      } catch (err) {
        this.logger.warn(`Failed to fetch sparklines: ${err}`);
      }
    }

    return {
      queries,
      pagination: { total, page, pageSize },
      totalLoadMs,
      totalCalls: totalCallsSum,
    };
  }

  private async getBatchSparklines(
    organizationId: string,
    instanceId: string | undefined,
    engine: string | undefined,
    queryIds: string[],
    from: string,
    to: string,
    buckets: number,
    whereClauses: string[],
    baseParams: Record<string, unknown>,
    isMySqlFamily: boolean,
    isClickHouse: boolean,
  ): Promise<Map<string, number[]>> {
    const result = new Map<string, number[]>();
    if (!queryIds.length) return result;

    const table = this.tableForEngine(engine);
    const idField = isMySqlFamily ? "digest" : isClickHouse ? "query_fingerprint" : "toString(queryid)";
    const durationSum = isClickHouse
      ? "sum(query_duration_ms)"
      : isMySqlFamily
        ? "sum(total_time_us)"
        : "sum(total_exec_time_ms)";

    const fromMs = new Date(from).getTime();
    const toMs = new Date(to).getTime();
    const bucketSeconds = Math.max(1, Math.floor((toMs - fromMs) / 1000 / buckets));

    const query = `
      SELECT
        ${idField} AS qid,
        toUnixTimestamp(toStartOfInterval(timestamp, INTERVAL {bucketSeconds:UInt32} second)) AS bucket_ts,
        ${durationSum} AS load_value
      FROM ${this.q(table)}
      WHERE ${whereClauses.join(" AND ")}
        AND ${idField} IN {queryIds:Array(String)}
      GROUP BY qid, bucket_ts
      ORDER BY bucket_ts ASC`;

    const chResult = await this.clickhouse.getClient().query({
      query,
      query_params: { ...baseParams, bucketSeconds, queryIds },
      format: "JSONEachRow",
    });

    const sparkRows = (await chResult.json()) as any[];

    for (const r of sparkRows) {
      const qid = r.qid ?? "";
      if (!result.has(qid)) result.set(qid, new Array(buckets).fill(0));
      const arr = result.get(qid)!;
      const ts = Number(r.bucket_ts ?? 0);
      const idx = Math.min(buckets - 1, Math.floor((ts - Math.floor(fromMs / 1000)) / bucketSeconds));
      if (idx >= 0 && idx < buckets) {
        arr[idx] += Number(r.load_value ?? 0);
      }
    }

    return result;
  }

  async getQueryDetail(
    organizationId: string,
    instanceId: string,
    engine: string,
    queryId: string,
    from: string,
    to: string,
  ): Promise<QANQuery | null> {
    const table = this.tableForEngine(engine);
    const isClickHouse = engine === "clickhouse";
    const isMySqlFamily = engine === "mysql" || engine === "mariadb" || engine === "percona" || !engine;

    const idField = isMySqlFamily ? "digest" : isClickHouse ? "query_fingerprint" : "toString(queryid)";
    const fingerprintField = isMySqlFamily ? "digest_text" : isClickHouse ? "query_fingerprint" : "fingerprint";

    let selectFields: string;
    let groupBy: string;

    if (isMySqlFamily) {
      selectFields = `
        ${idField} AS query_id,
        ${fingerprintField} AS fingerprint,
        schema_name,
        sum(calls) AS calls,
        sum(total_time_us) AS total_time_us,
        avg(avg_time_us) AS avg_time,
        max(max_time_us) AS max_time,
        quantile(0.95)(avg_time_us) AS p95_time,
        quantile(0.99)(avg_time_us) AS p99_time,
        sum(rows_sent) AS rows_sent,
        sum(rows_examined) AS rows_examined,
        sum(rows_affected) AS rows_affected,
        sum(tmp_tables) AS tmp_tables,
        sum(tmp_disk_tables) AS tmp_disk_tables,
        sum(no_index_used) AS no_index_used_count,
        min(timestamp) AS first_seen,
        max(timestamp) AS last_seen`;
      groupBy = `${idField}, ${fingerprintField}, schema_name`;
    } else if (isClickHouse) {
      selectFields = `
        ${idField} AS query_id,
        ${fingerprintField} AS fingerprint,
        '' AS schema_name,
        count() AS calls,
        sum(query_duration_ms) * 1000 AS total_time_us,
        avg(query_duration_ms) * 1000 AS avg_time_us,
        max(query_duration_ms) * 1000 AS max_time_us,
        quantile(0.95)(query_duration_ms) * 1000 AS p95_time_us,
        quantile(0.99)(query_duration_ms) * 1000 AS p99_time_us,
        sum(read_rows) AS rows_sent,
        sum(read_rows) AS rows_examined,
        0 AS rows_affected,
        0 AS tmp_tables,
        0 AS tmp_disk_tables,
        0 AS no_index_used_count,
        min(timestamp) AS first_seen,
        max(timestamp) AS last_seen`;
      groupBy = `${idField}, ${fingerprintField}`;
    } else {
      selectFields = `
        ${idField} AS query_id,
        ${fingerprintField} AS fingerprint,
        dbname AS schema_name,
        sum(calls) AS calls,
        sum(total_exec_time_ms) * 1000 AS total_time_us,
        avg(mean_exec_time_ms) * 1000 AS avg_time_us,
        max(max_exec_time_ms) * 1000 AS max_time_us,
        quantile(0.95)(mean_exec_time_ms) * 1000 AS p95_time_us,
        quantile(0.99)(mean_exec_time_ms) * 1000 AS p99_time_us,
        sum(rows) AS rows_sent,
        sum(rows) AS rows_examined,
        0 AS rows_affected,
        0 AS tmp_tables,
        0 AS tmp_disk_tables,
        0 AS no_index_used_count,
        min(timestamp) AS first_seen,
        max(timestamp) AS last_seen`;
      groupBy = `${idField}, ${fingerprintField}, dbname`;
    }

    const query = `
      SELECT ${selectFields}
      FROM ${this.q(table)}
      WHERE organization_id = {organizationId:String}
        AND instance_id = {instanceId:String}
        AND ${idField} = {queryId:String}
        AND timestamp >= parseDateTime64BestEffort({fromTime:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({toTime:String}, 3)
      GROUP BY ${groupBy}
      LIMIT 1`;

    const result = await this.clickhouse.getClient().query({
      query,
      query_params: { organizationId, instanceId, queryId, fromTime: from, toTime: to },
      format: "JSONEachRow",
    });
    const rows = (await result.json()) as any[];
    if (!rows.length) return null;

    const r = rows[0];
    return {
      queryId: r.query_id,
      fingerprint: r.fingerprint,
      schema: r.schema_name ?? "",
      engine: engine as QANQuery["engine"],
      calls: Number(r.calls ?? 0),
      totalDurationMs: Number(r.total_time_us ?? 0) / 1000,
      avgDurationMs: Number(r.avg_time ?? r.avg_time_us ?? 0) / 1000,
      maxDurationMs: Number(r.max_time ?? r.max_time_us ?? 0) / 1000,
      p95DurationMs: Number(r.p95_time ?? r.p95_time_us ?? 0) / 1000,
      p99DurationMs: Number(r.p99_time ?? r.p99_time_us ?? 0) / 1000,
      rowsExamined: Number(r.rows_examined ?? 0),
      rowsSent: Number(r.rows_sent ?? 0),
      rowsAffected: Number(r.rows_affected ?? 0),
      tmpTables: Number(r.tmp_tables ?? 0),
      tmpDiskTables: Number(r.tmp_disk_tables ?? 0),
      noIndexUsed: Number(r.no_index_used_count ?? 0) > 0,
      firstSeen: r.first_seen,
      lastSeen: r.last_seen,
    };
  }

  async getQueryExamples(
    organizationId: string,
    instanceId: string,
    engine: string,
    queryId: string,
    from: string,
    to: string,
    limit: number,
  ): Promise<QANQueryExample[]> {
    const table = this.tableForEngine(engine);
    const isClickHouse = engine === "clickhouse";
    const isMySqlFamily = !isClickHouse && engine !== "postgresql";
    const idField = isMySqlFamily ? "digest" : isClickHouse ? "query_fingerprint" : "toString(queryid)";

    const selectFields = isClickHouse
      ? `timestamp, normalized_query AS query_text, query_duration_ms AS duration_ms, read_rows AS rows_sent, read_rows AS rows_examined, '' AS schema, user, client_hostname AS host, exception AS error`
      : isMySqlFamily
        ? `timestamp, digest_text AS query_text, avg_time_us / 1000 AS duration_ms, rows_sent, rows_examined, schema_name AS schema, '' AS user, '' AS host, '' AS error`
        : `timestamp, fingerprint AS query_text, mean_exec_time_ms AS duration_ms, rows AS rows_sent, rows AS rows_examined, dbname AS schema, usename AS user, '' AS host, '' AS error`;

    const query = `
      SELECT ${selectFields}
      FROM ${this.q(table)}
      WHERE organization_id = {organizationId:String}
        AND instance_id = {instanceId:String}
        AND ${idField} = {queryId:String}
        AND timestamp >= parseDateTime64BestEffort({fromTime:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({toTime:String}, 3)
      ORDER BY timestamp DESC
      LIMIT {limit:UInt32}`;

    const result = await this.clickhouse.getClient().query({
      query,
      query_params: { organizationId, instanceId, queryId, fromTime: from, toTime: to, limit },
      format: "JSONEachRow",
    });

    const rows = (await result.json()) as any[];
    return rows.map((r) => ({
      timestamp: r.timestamp,
      queryText: r.query_text ?? "",
      durationMs: Number(r.duration_ms ?? 0),
      rowsSent: Number(r.rows_sent ?? 0),
      rowsExamined: Number(r.rows_examined ?? 0),
      schema: r.schema ?? "",
      user: r.user ?? undefined,
      host: r.host ?? undefined,
      error: r.error || undefined,
    }));
  }

  async getQueryTables(
    organizationId: string,
    instanceId: string,
    engine: string,
    queryId: string,
  ): Promise<QANQueryTable[]> {
    const table = this.tableForEngine(engine);
    const isClickHouse = engine === "clickhouse";
    const isMySqlFamily = !isClickHouse && engine !== "postgresql";

    if (isClickHouse) {
      const query = `
        SELECT
          '' AS schema,
          splitByChar('.', toJSONString(arrayDistinct(arrayMap(
            x -> splitByChar('.', x)[2],
            extractAll(normalized_query, '(?:FROM|JOIN|INTO)\\\\s+(?:\\\\w+\\\\.)?(\\\\w+)')
          ))))[1] AS table_name,
          'Select' AS access_type,
          sum(read_rows) AS rows_read,
          '' AS index_used
        FROM ${this.q(table)}
        WHERE organization_id = {organizationId:String}
          AND instance_id = {instanceId:String}
          AND query_fingerprint = {queryId:String}
        GROUP BY table_name
        ORDER BY rows_read DESC
        LIMIT 20`;

      const result = await this.clickhouse.getClient().query({
        query,
        query_params: { organizationId, instanceId, queryId },
        format: "JSONEachRow",
      });
      const rows = (await result.json()) as any[];
      return rows
        .filter((r) => r.table_name && r.table_name !== '')
        .map((r) => ({
          schema: r.schema ?? "",
          table: r.table_name,
          accessType: r.access_type ?? "Select",
          rowsRead: Number(r.rows_read ?? 0),
          indexUsed: r.index_used || undefined,
        }));
    }

    if (engine === "postgresql") {
      const statsTable = "db_postgresql_table_stats";
      const qTable = this.q(table);
      const qStats = this.q(statsTable);

      const query = `
        SELECT
          schema_name,
          table_name,
          'Seq Scan' AS access_type,
          sum(seq_scan) AS rows_read,
          '' AS index_used
        FROM ${qStats}
        WHERE organization_id = {organizationId:String}
          AND instance_id = {instanceId:String}
          AND timestamp >= now64(3) - INTERVAL 1 HOUR
        GROUP BY schema_name, table_name
        ORDER BY rows_read DESC
        LIMIT 20`;

      try {
        const result = await this.clickhouse.getClient().query({
          query,
          query_params: { organizationId, instanceId, queryId },
          format: "JSONEachRow",
        });
        const rows = (await result.json()) as any[];
        return rows.map((r) => ({
          schema: r.schema_name ?? "",
          table: r.table_name ?? "",
          accessType: r.access_type ?? "Seq Scan",
          rowsRead: Number(r.rows_read ?? 0),
          indexUsed: r.index_used || undefined,
        }));
      } catch {
        return [];
      }
    }

    if (isMySqlFamily) {
      const query = `
        SELECT
          schema_name,
          digest_text,
          'Full Scan' AS access_type,
          sum(rows_examined) AS rows_read
        FROM ${this.q(table)}
        WHERE organization_id = {organizationId:String}
          AND instance_id = {instanceId:String}
          AND digest = {queryId:String}
        GROUP BY schema_name, digest_text
        ORDER BY rows_read DESC
        LIMIT 20`;

      try {
        const result = await this.clickhouse.getClient().query({
          query,
          query_params: { organizationId, instanceId, queryId },
          format: "JSONEachRow",
        });
        const rows = (await result.json()) as any[];
        return rows.map((r) => ({
          schema: r.schema_name ?? "",
          table: "unknown",
          accessType: r.access_type ?? "Full Scan",
          rowsRead: Number(r.rows_read ?? 0),
        }));
      } catch {
        return [];
      }
    }

    return [];
  }

  async getTimeDistribution(
    organizationId: string,
    instanceId: string,
    engine: string,
    queryId: string,
    from: string,
    to: string,
  ): Promise<QANTimeBucket[]> {
    const table = this.tableForEngine(engine);
    const isClickHouse = engine === "clickhouse";
    const isMySqlFamily = !isClickHouse && engine !== "postgresql";
    const idField = isMySqlFamily ? "digest" : isClickHouse ? "query_fingerprint" : "toString(queryid)";
    const durationCol = isClickHouse ? "query_duration_ms" : isMySqlFamily ? "avg_time_us / 1000" : "mean_exec_time_ms";

    const query = `
      SELECT
        multiIf(
          ${durationCol} < 1, '< 1ms',
          ${durationCol} < 10, '1-10ms',
          ${durationCol} < 100, '10-100ms',
          ${durationCol} < 1000, '100ms-1s',
          '>= 1s'
        ) AS time_range,
        count() AS cnt
      FROM ${this.q(table)}
      WHERE organization_id = {organizationId:String}
        AND instance_id = {instanceId:String}
        AND ${idField} = {queryId:String}
        AND timestamp >= parseDateTime64BestEffort({fromTime:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({toTime:String}, 3)
      GROUP BY time_range
      ORDER BY cnt DESC`;

    const result = await this.clickhouse.getClient().query({
      query,
      query_params: { organizationId, instanceId, queryId, fromTime: from, toTime: to },
      format: "JSONEachRow",
    });

    const rows = (await result.json()) as any[];
    const total = rows.reduce((sum, r) => sum + Number(r.cnt), 0);

    const order = ["< 1ms", "1-10ms", "10-100ms", "100ms-1s", ">= 1s"];
    return order
      .map((range) => {
        const row = rows.find((r) => r.time_range === range);
        const count = row ? Number(row.cnt) : 0;
        return {
          range,
          count,
          percentage: total > 0 ? Math.round((count / total) * 10000) / 100 : 0,
        };
      })
      .filter((b) => b.count > 0);
  }

  async getLoadSparkline(
    organizationId: string,
    instanceId: string,
    engine: string,
    queryId: string,
    from: string,
    to: string,
    buckets: number = 12,
  ): Promise<number[]> {
    const table = this.tableForEngine(engine);
    const isClickHouse = engine === "clickhouse";
    const isMySqlFamily = !isClickHouse && engine !== "postgresql";
    const idField = isMySqlFamily ? "digest" : isClickHouse ? "query_fingerprint" : "toString(queryid)";
    const durationCol = isClickHouse
      ? "sum(query_duration_ms)"
      : engine === "postgresql"
        ? "sum(total_exec_time_ms)"
        : "sum(total_time_us)";

    const query = `
      SELECT
        toUnixTimestamp(toStartOfInterval(timestamp, INTERVAL {bucketSeconds:UInt32} second)) AS bucket_ts,
        ${durationCol} AS load_value
      FROM ${this.q(table)}
      WHERE organization_id = {organizationId:String}
        AND instance_id = {instanceId:String}
        AND ${idField} = {queryId:String}
        AND timestamp >= parseDateTime64BestEffort({fromTime:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({toTime:String}, 3)
      GROUP BY bucket_ts
      ORDER BY bucket_ts ASC
      LIMIT {limit:UInt32}`;

    const fromMs = new Date(from).getTime();
    const toMs = new Date(to).getTime();
    const rangeMs = toMs - fromMs;
    const bucketSeconds = Math.max(1, Math.floor(rangeMs / 1000 / buckets));

    const result = await this.clickhouse.getClient().query({
      query,
      query_params: {
        organizationId,
        instanceId,
        queryId,
        fromTime: from,
        toTime: to,
        bucketSeconds,
        limit: buckets,
      },
      format: "JSONEachRow",
    });

    const rows = (await result.json()) as any[];
    const sparkline: number[] = new Array(buckets).fill(0);

    for (const r of rows) {
      const ts = Number(r.bucket_ts ?? 0);
      const idx = Math.min(buckets - 1, Math.floor((ts - Math.floor(fromMs / 1000)) / bucketSeconds));
      if (idx >= 0 && idx < buckets) {
        sparkline[idx] = Number(r.load_value ?? 0);
      }
    }

    return sparkline;
  }

  async getFilterOptions(
    organizationId: string,
    engine?: string,
    instanceId?: string,
    from?: string,
    to?: string,
  ): Promise<QANFilterGroup[]> {
    const table = this.tableForEngine(engine);
    const isClickHouse = engine === "clickhouse";

    const where = [`organization_id = {organizationId:String}`];
    const qp: Record<string, unknown> = { organizationId };

    if (instanceId) {
      where.push(`instance_id = {instanceId:String}`);
      qp.instanceId = instanceId;
    }
    if (from) {
      where.push(`timestamp >= parseDateTime64BestEffort({fromTime:String}, 3)`);
      qp.fromTime = from;
    }
    if (to) {
      where.push(`timestamp <= parseDateTime64BestEffort({toTime:String}, 3)`);
      qp.toTime = to;
    }

    const whereClause = where.join(" AND ");

    // Schema filter
    const schemaCol = isClickHouse ? "''" : (engine === "postgresql" ? "dbname" : "schema_name");
    const schemaQuery = `
      SELECT ${schemaCol} AS val, count() AS cnt
      FROM ${this.q(table)}
      WHERE ${whereClause}
      GROUP BY ${schemaCol}
      ORDER BY cnt DESC
      LIMIT 50`;

    const schemaResult = await this.clickhouse.getClient().query({
      query: schemaQuery,
      query_params: qp,
      format: "JSONEachRow",
    });
    const schemaRows = (await schemaResult.json()) as any[];
    const schemaTotal = schemaRows.reduce((s, r) => s + Number(r.cnt), 0);
    const schemaGroup: QANFilterGroup = {
      name: "Schema",
      values: schemaRows.map((r) => ({
        value: r.val ?? "",
        count: Number(r.cnt),
        percentage: schemaTotal > 0 ? Math.round((Number(r.cnt) / schemaTotal) * 10000) / 100 : 0,
      })),
    };

    const groups: QANFilterGroup[] = [schemaGroup];

    // Query kind filter (ClickHouse only)
    if (isClickHouse) {
      const kindQuery = `
        SELECT query_kind AS val, count() AS cnt
        FROM ${this.q(table)}
        WHERE ${whereClause}
        GROUP BY query_kind
        ORDER BY cnt DESC
        LIMIT 20`;

      const kindResult = await this.clickhouse.getClient().query({
        query: kindQuery,
        query_params: qp,
        format: "JSONEachRow",
      });
      const kindRows = (await kindResult.json()) as any[];
      const kindTotal = kindRows.reduce((s, r) => s + Number(r.cnt), 0);
      groups.push({
        name: "Query Kind",
        values: kindRows.map((r) => ({
          value: r.val ?? "",
          count: Number(r.cnt),
          percentage: kindTotal > 0 ? Math.round((Number(r.cnt) / kindTotal) * 10000) / 100 : 0,
        })),
      });
    }

    // Engine filter (cross-engine)
    if (!engine) {
      const engineQuery = `
        SELECT
          multiIf(
            table = 'db_mysql_queries', 'mysql',
            table = 'db_postgresql_queries', 'postgresql',
            table = 'db_clickhouse_queries', 'clickhouse',
            'unknown'
          ) AS val,
          count() AS cnt
        FROM system.tables
        WHERE database = {db:String}
          AND table IN ('db_mysql_queries', 'db_postgresql_queries', 'db_clickhouse_queries')
        GROUP BY val
        ORDER BY cnt DESC`;

      try {
        const engineResult = await this.clickhouse.getClient().query({
          query: engineQuery,
          query_params: { db: this.db() },
          format: "JSONEachRow",
        });
        const engineRows = (await engineResult.json()) as any[];
        if (engineRows.length > 0) {
          const engineTotal = engineRows.reduce((s, r) => s + Number(r.cnt), 0);
          groups.unshift({
            name: "Engine",
            values: engineRows.map((r) => ({
              value: r.val,
              count: Number(r.cnt),
              percentage: engineTotal > 0 ? Math.round((Number(r.cnt) / engineTotal) * 10000) / 100 : 0,
            })),
          });
        }
      } catch {
        // Engine filter is optional
      }
    }

    return groups;
  }

  // ─────────────────────────────────────────────────────────────
  // Unified QAN read from qan_metrics table (TFO-Agent v1.2+)
  // ─────────────────────────────────────────────────────────────

  async listQueriesUnified(params: QANListParams): Promise<QANListResult> {
    const {
      organizationId,
      agentId,
      engine,
      engines,
      schema,
      schemas,
      user,
      search,
      sort = "total_time",
      order = "DESC",
      page = 1,
      pageSize = 50,
      from,
      to,
    } = params;

    const offset = (page - 1) * pageSize;
    const where: string[] = [`organization_id = {organizationId:String}`];
    const qp: Record<string, unknown> = { organizationId };

    if (agentId) {
      where.push(`agent_id = {agentId:String}`);
      qp.agentId = agentId;
    }
    if (engine) {
      const agentTypes = Object.entries(AGENT_TYPE_TO_ENGINE)
        .filter(([, eng]) => eng === engine)
        .map(([at]) => at);
      if (agentTypes.length > 0) {
        const quoted = agentTypes.map((t) => `'${t}'`).join(",");
        where.push(`agent_type IN (${quoted})`);
      }
    }
    if (engines && engines.length) {
      const agentTypes: string[] = [];
      for (const eng of engines) {
        for (const [at, e] of Object.entries(AGENT_TYPE_TO_ENGINE)) {
          if (e === eng) agentTypes.push(at);
        }
      }
      if (agentTypes.length > 0) {
        const quoted = agentTypes.map((t) => `'${t}'`).join(",");
        where.push(`agent_type IN (${quoted})`);
      }
    }
    if (schema) {
      where.push(`database_name = {schema:String}`);
      qp.schema = schema;
    }
    if (schemas && schemas.length) {
      qp.schemas = schemas;
      where.push(`database_name IN {schemas:Array(String)}`);
    }
    if (params.queryKinds && params.queryKinds.length) {
      // qan_metrics has no query_kind column — filter on the leading SQL verb
      // of the example text (same derivation as the Query Kind filter group).
      const kinds = params.queryKinds.map((k) => k.toUpperCase());
      const verbs = ['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'CREATE', 'ALTER', 'DROP', 'WITH', 'SHOW', 'EXPLAIN', 'REPLACE', 'MERGE', 'TRUNCATE'];
      const known = kinds.filter((k) => verbs.includes(k));
      if (known.length > 0) {
        qp.queryVerbs = known;
        where.push(`upperUTF8(extract(example, '^(SELECT|INSERT|UPDATE|DELETE|CREATE|ALTER|DROP|WITH|SHOW|EXPLAIN|REPLACE|MERGE|TRUNCATE)')) IN {queryVerbs:Array(String)}`);
      }
    }
    if (user) {
      where.push(`username = {user:String}`);
      qp.user = user;
    }
    if (from) {
      where.push(`period_start >= parseDateTime64BestEffort({fromTime:String}, 3)`);
      qp.fromTime = from;
    }
    if (to) {
      where.push(`period_start <= parseDateTime64BestEffort({toTime:String}, 3)`);
      qp.toTime = to;
    }
    if (search) {
      qp.search = search;
      where.push(
        `(positionCaseInsensitive(fingerprint, {search:String}) > 0 OR positionCaseInsensitive(query_id, {search:String}) > 0 OR positionCaseInsensitive(example, {search:String}) > 0)`,
      );
    }

    const whereClause = where.join(" AND ");

    // Map sort fields
    const sortMap: Record<string, string> = {
      total_time: "sum(m_query_time_sum)",
      calls: "sum(num_queries)",
      avg_time: "avg_time",
      max_time: "max(m_query_time_max)",
      rows: "sum_rows_examined",
    };
    const sortField = sortMap[sort] ?? sortMap["total_time"];
    // SECURITY (H14): sortField is allowlisted via sortMap; `order` is raw user
    // input and must be normalized to a literal before interpolation.
    const safeOrder = safeSortOrder(order);

    const dataQuery = `
      SELECT
        query_id,
        any(fingerprint) AS fingerprint,
        any(example) AS example_text,
        any(database_name) AS schema_name,
        any(username) AS user_name,
        any(agent_type) AS raw_agent_type,
        sum(num_queries) AS calls,
        sum(m_query_time_sum) * 1000 AS total_duration_ms,
        sum(m_query_time_sum) / greatest(sum(m_query_time_cnt), 1) * 1000 AS avg_time,
        max(m_query_time_max) * 1000 AS max_duration_ms,
        max(m_query_time_p99) * 1000 AS p99_duration_ms,
        sum(greatest(simpleJSONExtractFloat(db_specific, 'm_rows_examined_sum'), simpleJSONExtractFloat(db_specific, 'm_rows_sum'))) AS sum_rows_examined,
        sum(greatest(simpleJSONExtractFloat(db_specific, 'm_rows_sent_sum'), simpleJSONExtractFloat(db_specific, 'm_rows_sum'))) AS sum_rows_sent,
        sum(simpleJSONExtractFloat(db_specific, 'm_rows_affected_sum')) AS sum_rows_affected,
        sum(simpleJSONExtractFloat(db_specific, 'm_tmp_tables_sum')) AS sum_tmp_tables,
        sum(simpleJSONExtractFloat(db_specific, 'm_tmp_disk_tables_sum')) AS sum_tmp_disk_tables,
        sum(simpleJSONExtractFloat(db_specific, 'm_no_index_used_sum')) AS sum_no_index_used,
        min(period_start) AS first_seen,
        max(period_start) AS last_seen,
        sum(m_query_time_sum) AS load
      FROM ${this.q("qan_metrics")}
      WHERE ${whereClause}
      GROUP BY query_id, agent_type
      ORDER BY ${sortField} ${safeOrder}
      LIMIT {pageSize:UInt32}
      OFFSET {offset:UInt32}`;

    qp.pageSize = pageSize;
    qp.offset = offset;

    const countQuery = `
      SELECT count() AS total, sum(load) AS total_load, sum(calls) AS total_calls
      FROM (
        SELECT query_id, agent_type,
               sum(m_query_time_sum) AS load,
               sum(num_queries) AS calls
        FROM ${this.q("qan_metrics")}
        WHERE ${whereClause}
        GROUP BY query_id, agent_type
      )`;

    let rows: any[] = [];
    let total = 0;
    let totalLoadMs = 0;
    let totalCalls = 0;

    try {
      const dataResult = await this.clickhouse.getClient().query({
        query: dataQuery,
        query_params: qp,
        format: "JSONEachRow",
      });
      rows = (await dataResult.json()) as any[];

      const countResult = await this.clickhouse.getClient().query({
        query: countQuery,
        query_params: qp,
        format: "JSONEachRow",
      });
      const countRows = (await countResult.json()) as any[];
      if (countRows.length > 0) {
        total = Number(countRows[0].total);
        totalLoadMs = Number(countRows[0].total_load) * 1000;
        totalCalls = Number(countRows[0].total_calls);
      }
    } catch (err) {
      this.logger.error(`Unified QAN query failed: ${err.message}`, err.stack);
    }

    const queries: QANQuery[] = rows.map((r) => ({
      queryId: String(r.query_id ?? ""),
      fingerprint: String(r.fingerprint ?? ""),
      queryText: String(r.example_text ?? ""),
      schema: String(r.schema_name ?? ""),
      engine: agentTypeToEngine(String(r.raw_agent_type ?? "")) as QANQuery["engine"],
      calls: Number(r.calls ?? 0),
      totalDurationMs: Number(r.total_duration_ms ?? 0),
      avgDurationMs: Number(r.avg_time ?? 0),
      maxDurationMs: Number(r.max_duration_ms ?? 0),
      p99DurationMs: r.p99_duration_ms ? Number(r.p99_duration_ms) : undefined,
      rowsExamined: Number(r.sum_rows_examined ?? 0),
      rowsSent: Number(r.sum_rows_sent ?? 0),
      rowsAffected: Number(r.sum_rows_affected ?? 0),
      tmpTables: Number(r.sum_tmp_tables ?? 0),
      tmpDiskTables: Number(r.sum_tmp_disk_tables ?? 0),
      noIndexUsed: Number(r.sum_no_index_used ?? 0) > 0,
      firstSeen: String(r.first_seen ?? ""),
      lastSeen: String(r.last_seen ?? ""),
      loadPercentage:
        totalLoadMs > 0
          ? Math.round((Number(r.load ?? 0) * 1000 / totalLoadMs) * 100) / 100
          : 0,
      loadSparkline: [],
    }));

    // Batch-fetch per-query load sparklines (real time-bucketed load from
    // qan_metrics.period_start) so the "Slow Query Trends" chart has data. The
    // legacy per-engine path did this; the unified path previously did not,
    // leaving every loadSparkline empty.
    if (queries.length > 0 && from && to) {
      try {
        const sparks = await this.getBatchSparklinesUnified(
          organizationId,
          agentId,
          queries.map((q) => q.queryId),
          from,
          to,
          20,
        );
        for (const q of queries) {
          q.loadSparkline = sparks.get(q.queryId) ?? [];
        }
      } catch (err) {
        this.logger.warn(`Unified QAN sparkline batch failed: ${err}`);
      }
    }

    return {
      queries,
      pagination: { total, page, pageSize },
      totalLoadMs,
      totalCalls,
    };
  }

  /**
   * Batch load-sparklines for the unified path — one grouped query returns a
   * time-bucketed load series per query_id, so we avoid N round-trips.
   */
  private async getBatchSparklinesUnified(
    organizationId: string,
    agentId: string | undefined,
    queryIds: string[],
    from: string,
    to: string,
    buckets: number,
  ): Promise<Map<string, number[]>> {
    const result = new Map<string, number[]>();
    if (!queryIds.length) return result;

    const fromMs = new Date(from).getTime();
    const toMs = new Date(to).getTime();
    const bucketSeconds = Math.max(1, Math.floor((toMs - fromMs) / 1000 / buckets));

    const where = [
      `organization_id = {organizationId:String}`,
      `period_start >= parseDateTime64BestEffort({fromTime:String}, 3)`,
      `period_start <= parseDateTime64BestEffort({toTime:String}, 3)`,
    ];
    const qp: Record<string, unknown> = {
      organizationId,
      fromTime: from,
      toTime: to,
      bucketSeconds,
    };
    if (agentId) {
      where.push(`agent_id = {agentId:String}`);
      qp.agentId = agentId;
    }
    qp.queryIds = queryIds;
    where.push(`query_id IN {queryIds:Array(String)}`);

    const query = `
      SELECT
        query_id AS qid,
        toUnixTimestamp(toStartOfInterval(period_start, INTERVAL {bucketSeconds:UInt32} SECOND)) AS bucket_ts,
        sum(m_query_time_sum) AS load_value
      FROM ${this.q("qan_metrics")}
      WHERE ${where.join(" AND ")}
      GROUP BY qid, bucket_ts
      ORDER BY bucket_ts ASC`;

    const chResult = await this.clickhouse.getClient().query({
      query,
      query_params: qp,
      format: "JSONEachRow",
    });
    const sparkRows = (await chResult.json()) as any[];

    const fromSec = Math.floor(fromMs / 1000);
    for (const r of sparkRows) {
      const qid = String(r.qid ?? "");
      if (!result.has(qid)) result.set(qid, new Array(buckets).fill(0));
      const arr = result.get(qid)!;
      const ts = Number(r.bucket_ts ?? 0);
      const idx = Math.min(buckets - 1, Math.max(0, Math.floor((ts - fromSec) / bucketSeconds)));
      arr[idx] += Number(r.load_value ?? 0);
    }
    return result;
  }

  async getFilterOptionsUnified(
    organizationId: string,
    agentId?: string,
    from?: string,
    to?: string,
    engine?: string,
  ): Promise<QANFilterGroup[]> {
    const where: string[] = [`organization_id = {organizationId:String}`];
    const qp: Record<string, unknown> = { organizationId };

    if (agentId) {
      where.push(`agent_id = {agentId:String}`);
      qp.agentId = agentId;
    }
    const agentTypes = engineAgentTypes(engine);
    if (agentTypes) {
      where.push(`agent_type IN (${agentTypes.map((t) => `'${t.replace(/'/g, "''")}'`).join(",")})`);
    }
    if (from) {
      where.push(`period_start >= parseDateTime64BestEffort({fromTime:String}, 3)`);
      qp.fromTime = from;
    }
    if (to) {
      where.push(`period_start <= parseDateTime64BestEffort({toTime:String}, 3)`);
      qp.toTime = to;
    }

    const whereClause = where.join(" AND ");
    const groups: QANFilterGroup[] = [];

    // Database/schema filter
    try {
      const schemaQuery = `
        SELECT database_name AS val, count() AS cnt
        FROM ${this.q("qan_metrics")}
        WHERE ${whereClause} AND database_name != ''
        GROUP BY database_name
        ORDER BY cnt DESC
        LIMIT 20`;
      const schemaResult = await this.clickhouse.getClient().query({
        query: schemaQuery,
        query_params: qp,
        format: "JSONEachRow",
      });
      const schemaRows = (await schemaResult.json()) as any[];
      const schemaTotal = schemaRows.reduce((s, r) => s + Number(r.cnt), 0);
      groups.push({
        name: "Schema",
        values: schemaRows.map((r) => ({
          value: r.val ?? "",
          count: Number(r.cnt),
          percentage:
            schemaTotal > 0
              ? Math.round((Number(r.cnt) / schemaTotal) * 10000) / 100
              : 0,
        })),
      });
    } catch {
      // Schema filter is optional
    }

    // Engine filter (derived from agent_type)
    try {
      const engineQuery = `
        SELECT agent_type AS val, count() AS cnt
        FROM ${this.q("qan_metrics")}
        WHERE ${whereClause}
        GROUP BY agent_type
        ORDER BY cnt DESC`;
      const engineResult = await this.clickhouse.getClient().query({
        query: engineQuery,
        query_params: qp,
        format: "JSONEachRow",
      });
      const engineRows = (await engineResult.json()) as any[];
      // Map agent_type → engine and merge counts
      const engineCounts = new Map<string, number>();
      for (const r of engineRows) {
        const eng = agentTypeToEngine(String(r.val ?? ""));
        engineCounts.set(eng, (engineCounts.get(eng) ?? 0) + Number(r.cnt));
      }
      const engineTotal = Array.from(engineCounts.values()).reduce(
        (s, c) => s + c,
        0,
      );
      if (engineCounts.size > 0) {
        const sorted = Array.from(engineCounts.entries()).sort(
          (a, b) => b[1] - a[1],
        );
        groups.unshift({
          name: "Engine",
          values: sorted.map(([val, cnt]) => ({
            value: val,
            count: cnt,
            percentage:
              engineTotal > 0
                ? Math.round((cnt / engineTotal) * 10000) / 100
                : 0,
          })),
        });
      }
    } catch {
      // Engine filter is optional
    }

    // Query Kind group — derived from the leading SQL verb of the example text
    // (qan_metrics has no query_kind column; fingerprints are pure hashes).
    try {
      const kindQuery = `
        SELECT extract(example, '^(SELECT|INSERT|UPDATE|DELETE|CREATE|ALTER|DROP|WITH|SHOW|EXPLAIN|REPLACE|MERGE|TRUNCATE)') AS val,
               count() AS cnt
        FROM ${this.q("qan_metrics")}
        WHERE ${whereClause} AND example != ''
        GROUP BY val
        ORDER BY cnt DESC
        LIMIT 20`;
      const kindResult = await this.clickhouse.getClient().query({
        query: kindQuery,
        query_params: qp,
        format: "JSONEachRow",
      });
      const kindRows = ((await kindResult.json()) as any[])
        .map((r) => ({ value: String(r.val ?? "").toUpperCase(), count: Number(r.cnt) }))
        .filter((r) => r.value !== "");
      if (kindRows.length > 0) {
        const kindTotal = kindRows.reduce((s, r) => s + r.count, 0);
        groups.push({
          name: "Query Kind",
          values: kindRows.map((r) => ({
            value: r.value,
            count: r.count,
            percentage:
              kindTotal > 0
                ? Math.round((r.count / kindTotal) * 10000) / 100
                : 0,
          })),
        });
      }
    } catch {
      // Query Kind filter is optional
    }

    return groups;
  }

  // ---------------------------------------------------------------------------
  // Unified detail / examples / sparkline (read from qan_metrics)
  // ---------------------------------------------------------------------------

  async getQueryDetailUnified(
    organizationId: string,
    queryId: string,
    from: string,
    to: string,
    agentId?: string,
    engine?: string,
  ): Promise<QANQuery | null> {
    const where = [
      `organization_id = {organizationId:String}`,
      `query_id = {queryId:String}`,
      `period_start >= parseDateTime64BestEffort({fromTime:String}, 3)`,
      `period_start <= parseDateTime64BestEffort({toTime:String}, 3)`,
    ];
    const qp: Record<string, unknown> = { organizationId, queryId, fromTime: from, toTime: to };
    if (agentId) {
      where.push(`agent_id = {agentId:String}`);
      qp.agentId = agentId;
    }
    const agentTypes = engineAgentTypes(engine);
    if (agentTypes) {
      where.push(`agent_type IN (${agentTypes.map((t) => `'${t.replace(/'/g, "''")}'`).join(",")})`);
    }

    const query = `
      SELECT
        query_id,
        any(fingerprint) AS fingerprint,
        any(example) AS example_text,
        any(database_name) AS schema_name,
        any(username) AS user_name,
        any(agent_type) AS raw_agent_type,
        sum(num_queries) AS calls,
        sum(m_query_time_sum) * 1000 AS total_duration_ms,
        sum(m_query_time_sum) / greatest(sum(m_query_time_cnt), 1) * 1000 AS avg_time,
        max(m_query_time_max) * 1000 AS max_duration_ms,
        max(m_query_time_p99) * 1000 AS p99_duration_ms,
        sum(greatest(simpleJSONExtractFloat(db_specific, 'm_rows_examined_sum'), simpleJSONExtractFloat(db_specific, 'm_rows_sum'))) AS sum_rows_examined,
        sum(greatest(simpleJSONExtractFloat(db_specific, 'm_rows_sent_sum'), simpleJSONExtractFloat(db_specific, 'm_rows_sum'))) AS sum_rows_sent,
        sum(simpleJSONExtractFloat(db_specific, 'm_rows_affected_sum')) AS sum_rows_affected,
        sum(simpleJSONExtractFloat(db_specific, 'm_tmp_tables_sum')) AS sum_tmp_tables,
        sum(simpleJSONExtractFloat(db_specific, 'm_tmp_disk_tables_sum')) AS sum_tmp_disk_tables,
        sum(simpleJSONExtractFloat(db_specific, 'm_no_index_used_sum')) AS sum_no_index_used,
        groupUniqArrayArray(tables) AS referenced_tables,
        sum(simpleJSONExtractFloat(db_specific, 'm_shared_blks_hit_sum')) AS io_blks_hit,
        sum(simpleJSONExtractFloat(db_specific, 'm_shared_blks_read_sum')) AS io_blks_read,
        sum(simpleJSONExtractFloat(db_specific, 'm_shared_blks_dirtied_sum')) AS io_blks_dirtied,
        sum(simpleJSONExtractFloat(db_specific, 'm_temp_blks_read_sum')) AS io_temp_blks_read,
        sum(simpleJSONExtractFloat(db_specific, 'm_blk_read_time_sum')) AS io_blk_read_time_ms,
        sum(simpleJSONExtractFloat(db_specific, 'm_blk_write_time_sum')) AS io_blk_write_time_ms,
        min(period_start) AS first_seen,
        max(period_start) AS last_seen
      FROM ${this.q("qan_metrics")}
      WHERE ${where.join(" AND ")}
      GROUP BY query_id
      LIMIT 1`;

    try {
      const result = await this.clickhouse.getClient().query({
        query,
        query_params: qp,
        format: "JSONEachRow",
      });
      const rows = (await result.json()) as any[];
      if (!rows.length) return null;
      const r = rows[0];
      return {
        queryId: String(r.query_id ?? ""),
        fingerprint: String(r.fingerprint ?? ""),
        queryText: String(r.example_text ?? ""),
        schema: String(r.schema_name ?? ""),
        engine: agentTypeToEngine(String(r.raw_agent_type ?? "")) as QANQuery["engine"],
        calls: Number(r.calls ?? 0),
        totalDurationMs: Number(r.total_duration_ms ?? 0),
        avgDurationMs: Number(r.avg_time ?? 0),
        maxDurationMs: Number(r.max_duration_ms ?? 0),
        p99DurationMs: r.p99_duration_ms ? Number(r.p99_duration_ms) : undefined,
        rowsExamined: Number(r.sum_rows_examined ?? 0),
        rowsSent: Number(r.sum_rows_sent ?? 0),
        rowsAffected: Number(r.sum_rows_affected ?? 0),
        tmpTables: Number(r.sum_tmp_tables ?? 0),
        tmpDiskTables: Number(r.sum_tmp_disk_tables ?? 0),
        noIndexUsed: Number(r.sum_no_index_used ?? 0) > 0,
        firstSeen: String(r.first_seen ?? ""),
        lastSeen: String(r.last_seen ?? ""),
        referencedTables: Array.isArray(r.referenced_tables) ? r.referenced_tables : [],
        ioStats: {
          sharedBlksHit: Number(r.io_blks_hit ?? 0),
          sharedBlksRead: Number(r.io_blks_read ?? 0),
          sharedBlksDirtied: Number(r.io_blks_dirtied ?? 0),
          tempBlksRead: Number(r.io_temp_blks_read ?? 0),
          blkReadTimeMs: Number(r.io_blk_read_time_ms ?? 0),
          blkWriteTimeMs: Number(r.io_blk_write_time_ms ?? 0),
        },
      };
    } catch (err) {
      this.logger.error(`Unified QAN detail failed: ${err.message}`, err.stack);
      return null;
    }
  }

  async getQueryExamplesUnified(
    organizationId: string,
    queryId: string,
    from: string,
    to: string,
    limit: number,
    agentId?: string,
    engine?: string,
  ): Promise<QANQueryExample[]> {
    const where = [
      `organization_id = {organizationId:String}`,
      `query_id = {queryId:String}`,
      `period_start >= parseDateTime64BestEffort({fromTime:String}, 3)`,
      `period_start <= parseDateTime64BestEffort({toTime:String}, 3)`,
    ];
    const qp: Record<string, unknown> = { organizationId, queryId, fromTime: from, toTime: to, limit };
    if (agentId) {
      where.push(`agent_id = {agentId:String}`);
      qp.agentId = agentId;
    }
    const agentTypes = engineAgentTypes(engine);
    if (agentTypes) {
      where.push(`agent_type IN (${agentTypes.map((t) => `'${t.replace(/'/g, "''")}'`).join(",")})`);
    }

    const query = `
      SELECT
        period_start AS timestamp,
        example AS query_text,
        -- m_query_time_* is in SECONDS → * 1000 for ms (matches the list/detail
        -- conversions). Use the bucket MEAN (sum/cnt), not max/cnt.
        m_query_time_sum / greatest(m_query_time_cnt, 1) * 1000 AS duration_ms,
        greatest(simpleJSONExtractFloat(db_specific, 'm_rows_sent_sum'), simpleJSONExtractFloat(db_specific, 'm_rows_sum')) AS rows_sent,
        greatest(simpleJSONExtractFloat(db_specific, 'm_rows_examined_sum'), simpleJSONExtractFloat(db_specific, 'm_rows_sum')) AS rows_examined,
        database_name AS schema,
        username AS user
      FROM ${this.q("qan_metrics")}
      WHERE ${where.join(" AND ")} AND example != ''
      ORDER BY period_start DESC
      LIMIT {limit:UInt32}`;

    try {
      const result = await this.clickhouse.getClient().query({
        query,
        query_params: qp,
        format: "JSONEachRow",
      });
      const rows = (await result.json()) as any[];
      return rows.map((r) => ({
        timestamp: String(r.timestamp ?? ""),
        queryText: String(r.query_text ?? ""),
        durationMs: Number(r.duration_ms ?? 0),
        rowsSent: Number(r.rows_sent ?? 0),
        rowsExamined: Number(r.rows_examined ?? 0),
        schema: String(r.schema ?? ""),
        user: r.user || undefined,
      }));
    } catch (err) {
      this.logger.error(`Unified QAN examples failed: ${err.message}`, err.stack);
      return [];
    }
  }

  async getLoadSparklineUnified(
    organizationId: string,
    queryId: string,
    from: string,
    to: string,
    buckets: number,
    agentId?: string,
    engine?: string,
  ): Promise<number[]> {
    const fromMs = new Date(from).getTime();
    const toMs = new Date(to).getTime();
    const bucketSeconds = Math.max(1, Math.floor((toMs - fromMs) / 1000 / buckets));

    const where = [
      `organization_id = {organizationId:String}`,
      `query_id = {queryId:String}`,
      `period_start >= parseDateTime64BestEffort({fromTime:String}, 3)`,
      `period_start <= parseDateTime64BestEffort({toTime:String}, 3)`,
    ];
    const qp: Record<string, unknown> = { organizationId, queryId, fromTime: from, toTime: to, bucketSeconds };
    if (agentId) {
      where.push(`agent_id = {agentId:String}`);
      qp.agentId = agentId;
    }
    const agentTypes = engineAgentTypes(engine);
    if (agentTypes) {
      where.push(`agent_type IN (${agentTypes.map((t) => `'${t.replace(/'/g, "''")}'`).join(",")})`);
    }

    const query = `
      SELECT
        toUnixTimestamp(toStartOfInterval(period_start, INTERVAL {bucketSeconds:UInt32} SECOND)) AS bucket_ts,
        sum(m_query_time_sum) AS load
      FROM ${this.q("qan_metrics")}
      WHERE ${where.join(" AND ")}
      GROUP BY bucket_ts
      ORDER BY bucket_ts ASC`;

    try {
      const result = await this.clickhouse.getClient().query({
        query,
        query_params: qp,
        format: "JSONEachRow",
      });
      const rows = (await result.json()) as any[];
      const arr = new Array(buckets).fill(0);
      for (const r of rows) {
        const ts = Number(r.bucket_ts ?? 0);
        const idx = Math.min(buckets - 1, Math.floor((ts - Math.floor(fromMs / 1000)) / bucketSeconds));
        if (idx >= 0 && idx < buckets) {
          arr[idx] += Number(r.load ?? 0);
        }
      }
      return arr;
    } catch (err) {
      this.logger.error(`Unified QAN sparkline failed: ${err.message}`, err.stack);
      return new Array(buckets).fill(0);
    }
  }
}
