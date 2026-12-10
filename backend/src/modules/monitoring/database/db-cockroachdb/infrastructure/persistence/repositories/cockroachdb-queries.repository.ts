import { Injectable } from "@nestjs/common";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import {
  ICockroachdbQueriesRepository,
  QueryFingerprint,
  ContentotionEvent,
} from "../../../domain/repositories/ICockroachdbQueriesRepository";

@Injectable()
export class CockroachdbQueriesRepository implements ICockroachdbQueriesRepository {
  private readonly database = process.env.CLICKHOUSE_DB || "telemetryflow_db";

  constructor(
    private readonly clickhouse: ClickHouseService,
  ) {}

  async queryTopStatements(
    orgId: string,
    instanceId: string,
    from: Date,
    to: Date,
    sort: string,
    limit: number,
  ): Promise<QueryFingerprint[]> {
    const useRollup =
      to.getTime() - from.getTime() > 6 * 3600 * 1000;
    const table = useRollup
      ? `${this.database}.db_cockroachdb_queries_1h`
      : `${this.database}.db_cockroachdb_queries`;

    const sortColumn = this.resolveSortColumn(sort, useRollup);

    const query = `
      SELECT
        fingerprint_id,
        any(query_fingerprint) AS query_fingerprint,
        any(app_name) AS app_name,
        ${useRollup ? "sum(execution_count_sum)" : "sum(execution_count)"} AS execution_count,
        avg(rows_read_avg) AS rows_read_avg,
        avg(rows_written_avg) AS rows_written_avg,
        avg(latency_mean_ms${useRollup ? "_avg" : ""}) AS latency_mean_ms,
        avg(latency_p50_ms${useRollup ? "_avg" : ""}) AS latency_p50_ms,
        avg(latency_p90_ms${useRollup ? "_avg" : ""}) AS latency_p90_ms,
        avg(latency_p99_ms${useRollup ? "_avg" : ""}) AS latency_p99_ms,
        avg(max_mem_usage_avg) AS max_mem_usage_avg,
        avg(contention_time_avg_ms) AS contention_time_avg_ms,
        avg(cpu_nanos_avg) AS cpu_nanos_avg,
        any(query_type) AS query_type
      FROM ${table}
      WHERE organization_id = {orgId:String}
        AND instance_id = {instanceId:String}
        AND timestamp >= parseDateTime64BestEffort({from:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({to:String}, 3)
      GROUP BY fingerprint_id
      ORDER BY ${sortColumn} DESC
      LIMIT ${limit}
    `;

    const result = await this.clickhouse.getClient().query({
      query,
      format: "JSONEachRow",
      query_params: {
        orgId,
        instanceId,
        from: from.toISOString(),
        to: to.toISOString(),
      },
    });

    const rows = (await result.json()) as Array<Record<string, string | number>>;
    return rows.map((r) => this.mapRowToFingerprint(r, useRollup));
  }

  async queryStatementDetail(
    orgId: string,
    instanceId: string,
    fingerprintId: string,
    from: Date,
    to: Date,
  ): Promise<QueryFingerprint | null> {
    const query = `
      SELECT
        fingerprint_id,
        any(query_fingerprint) AS query_fingerprint,
        any(app_name) AS app_name,
        sum(execution_count) AS execution_count,
        avg(rows_read_avg) AS rows_read_avg,
        avg(rows_written_avg) AS rows_written_avg,
        avg(latency_mean_ms) AS latency_mean_ms,
        avg(latency_p50_ms) AS latency_p50_ms,
        avg(latency_p90_ms) AS latency_p90_ms,
        avg(latency_p99_ms) AS latency_p99_ms,
        avg(max_mem_usage_avg) AS max_mem_usage_avg,
        avg(contention_time_avg_ms) AS contention_time_avg_ms,
        avg(cpu_nanos_avg) AS cpu_nanos_avg,
        any(query_type) AS query_type
      FROM ${this.database}.db_cockroachdb_queries
      WHERE organization_id = {orgId:String}
        AND instance_id = {instanceId:String}
        AND fingerprint_id = {fingerprintId:String}
        AND timestamp >= parseDateTime64BestEffort({from:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({to:String}, 3)
      GROUP BY fingerprint_id
      LIMIT 1
    `;

    const result = await this.clickhouse.getClient().query({
      query,
      format: "JSONEachRow",
      query_params: {
        orgId,
        instanceId,
        fingerprintId,
        from: from.toISOString(),
        to: to.toISOString(),
      },
    });

    const rows = (await result.json()) as Array<Record<string, string | number>>;
    if (rows.length === 0) return null;
    return this.mapRowToFingerprint(rows[0], false);
  }

  async queryContentionEvents(
    orgId: string,
    instanceId: string,
    from: Date,
    to: Date,
  ): Promise<ContentotionEvent[]> {
    const query = `
      SELECT
        labels['table_id'] AS table_id,
        labels['index_id'] AS index_id,
        labels['key'] AS key,
        labels['txn_id'] AS txn_id,
        sum(metric_value) AS total_count,
        max(toDateTime64(timestamp, 3)) AS last_seen
      FROM ${this.database}.db_cockroachdb_metrics
      WHERE organization_id = {orgId:String}
        AND instance_id = {instanceId:String}
        AND metric_name = 'crdb.contention.events'
        AND timestamp >= parseDateTime64BestEffort({from:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({to:String}, 3)
      GROUP BY table_id, index_id, key, txn_id
      ORDER BY total_count DESC
      LIMIT 100
    `;

    const result = await this.clickhouse.getClient().query({
      query,
      format: "JSONEachRow",
      query_params: {
        orgId,
        instanceId,
        from: from.toISOString(),
        to: to.toISOString(),
      },
    });

    const rows = (await result.json()) as Array<Record<string, string | number>>;
    return rows.map((r) => ({
      tableId: String(r.table_id || ""),
      indexId: String(r.index_id || ""),
      numContentionEvents: Number(r.total_count || 0),
      cumulativeContentionTime: "",
      key: String(r.key || ""),
      txnId: String(r.txn_id || ""),
      count: Number(r.total_count || 0),
    }));
  }

  private resolveSortColumn(sort: string, useRollup: boolean): string {
    switch (sort) {
      case "latency":
        return useRollup ? "avg(latency_p99_ms_avg)" : "avg(latency_p99_ms)";
      case "count":
        return useRollup ? "sum(execution_count_sum)" : "sum(execution_count)";
      case "contention":
        return "avg(contention_time_avg_ms)";
      default:
        return useRollup ? "sum(execution_count_sum)" : "sum(execution_count)";
    }
  }

  private mapRowToFingerprint(
    r: Record<string, string | number>,
    _useRollup: boolean,
  ): QueryFingerprint {
    return {
      fingerprintId: String(r.fingerprint_id || ""),
      queryFingerprint: String(r.query_fingerprint || ""),
      appName: String(r.app_name || ""),
      executionCount: Number(r.execution_count || 0),
      rowsReadAvg: Number(r.rows_read_avg || 0),
      rowsWrittenAvg: Number(r.rows_written_avg || 0),
      latencyMeanMs: Number(r.latency_mean_ms || 0),
      latencyP50Ms: Number(r.latency_p50_ms || 0),
      latencyP90Ms: Number(r.latency_p90_ms || 0),
      latencyP99Ms: Number(r.latency_p99_ms || 0),
      maxMemUsageAvg: Number(r.max_mem_usage_avg || 0),
      contentionTimeAvgMs: Number(r.contention_time_avg_ms || 0),
      cpuNanosAvg: Number(r.cpu_nanos_avg || 0),
      queryType: String(r.query_type || ""),
    };
  }
}
