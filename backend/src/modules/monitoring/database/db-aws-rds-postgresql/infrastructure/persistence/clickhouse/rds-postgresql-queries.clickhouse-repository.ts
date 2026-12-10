import { Injectable, Logger } from "@nestjs/common";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import {
  IRDSPostgreSQLQueriesRepository,
  RDSPostgreSQLQueryInsert,
  RDSPostgreSQLQueryRecord,
} from "../../../domain/repositories/rds-postgresql-queries.repository.interface";

@Injectable()
export class RdsPostgresqlQueriesClickHouseRepository
  implements IRDSPostgreSQLQueriesRepository
{
  private readonly logger = new Logger(
    RdsPostgresqlQueriesClickHouseRepository.name,
  );

  private readonly BASE_TABLE = "db_rds_pg_queries";

  constructor(private readonly clickhouse: ClickHouseService) {}

  private q(table: string): string {
    return this.clickhouse.qualifyTable(table);
  }

  async insertBatch(stats: RDSPostgreSQLQueryInsert[]): Promise<void> {
    if (stats.length === 0) return;

    try {
      await this.clickhouse.getClient().insert({
        table: this.q(this.BASE_TABLE),
        values: stats,
        format: "JSONEachRow",
      });
    } catch (error) {
      this.logger.error(
        `Failed to insert RDS PostgreSQL query stats: ${error instanceof Error ? error.message : String(error)}`,
      );
      throw error;
    }
  }

  async getTopQueries(params: {
    organizationId: string;
    instanceId?: string;
    dbInstanceIdentifier?: string;
    orderBy: keyof RDSPostgreSQLQueryRecord;
    startTime: Date;
    endTime: Date;
    limit?: number;
    dbName?: string;
  }): Promise<RDSPostgreSQLQueryRecord[]> {
    const {
      organizationId,
      instanceId,
      dbInstanceIdentifier,
      orderBy,
      startTime,
      endTime,
      limit,
      dbName,
    } = params;

    const conditions = [
      `organization_id = {organizationId:String}`,
      `timestamp >= parseDateTime64BestEffort({fromTime:String}, 3)`,
      `timestamp <= parseDateTime64BestEffort({toTime:String}, 3)`,
    ];

    if (instanceId) {
      conditions.push(`instance_id = {instanceId:String}`);
    }
    if (dbInstanceIdentifier) {
      conditions.push(`db_instance_identifier = {dbInstanceIdentifier:String}`);
    }
    if (dbName) {
      conditions.push(`db_name = {dbName:String}`);
    }

    // Map domain field names to ClickHouse column names
    const orderColumnMap: Record<string, string> = {
      totalExecTimeMs: "total_exec_time_ms",
      meanExecTimeMs: "mean_exec_time_ms",
      maxExecTimeMs: "max_exec_time_ms",
      calls: "calls",
      rows: "rows",
      totalIOTimeMs: "blk_read_time_ms + blk_write_time_ms",
    };

    const orderColumn = orderColumnMap[orderBy] ?? "total_exec_time_ms";

    const query = `
      SELECT
        timestamp,
        instance_id AS instanceId,
        db_instance_identifier AS dbInstanceIdentifier,
        query_id AS queryId,
        query_text AS queryText,
        fingerprint,
        db_name AS dbName,
        user_name AS userName,
        calls,
        total_exec_time_ms AS totalExecTimeMs,
        mean_exec_time_ms AS meanExecTimeMs,
        min_exec_time_ms AS minExecTimeMs,
        max_exec_time_ms AS maxExecTimeMs,
        rows,
        shared_blks_hit AS sharedBlksHit,
        shared_blks_read AS sharedBlksRead,
        (blk_read_time_ms + blk_write_time_ms) AS totalIOTimeMs,
        if((shared_blks_hit + shared_blks_read) > 0,
          shared_blks_hit / (shared_blks_hit + shared_blks_read) * 100,
          100) AS cacheHitRatio
      FROM ${this.q(this.BASE_TABLE)}
      WHERE ${conditions.join(" AND ")}
      ORDER BY ${orderColumn} DESC
      LIMIT {limit:UInt32}
    `;

    const queryParams: Record<string, unknown> = {
      organizationId,
      fromTime: startTime.toISOString(),
      toTime: endTime.toISOString(),
      limit: limit ?? 25,
    };

    if (instanceId) queryParams.instanceId = instanceId;
    if (dbInstanceIdentifier) queryParams.dbInstanceIdentifier = dbInstanceIdentifier;
    if (dbName) queryParams.dbName = dbName;

    const result = await this.clickhouse.getClient().query({
      query,
      query_params: queryParams,
      format: "JSONEachRow",
    });

    const rows = (await result.json()) as Array<Record<string, string | number>>;
    return rows.map((r) => ({
      timestamp: String(r.timestamp),
      instanceId: String(r.instanceId),
      dbInstanceIdentifier: String(r.dbInstanceIdentifier),
      queryId: String(r.queryId),
      queryText: String(r.queryText),
      fingerprint: String(r.fingerprint ?? ""),
      dbName: String(r.dbName ?? ""),
      userName: String(r.userName ?? ""),
      calls: Number(r.calls),
      totalExecTimeMs: Number(r.totalExecTimeMs),
      meanExecTimeMs: Number(r.meanExecTimeMs),
      minExecTimeMs: Number(r.minExecTimeMs),
      maxExecTimeMs: Number(r.maxExecTimeMs),
      rows: Number(r.rows),
      sharedBlksHit: Number(r.sharedBlksHit),
      sharedBlksRead: Number(r.sharedBlksRead),
      totalIOTimeMs: Number(r.totalIOTimeMs),
      cacheHitRatio: Number(Number(r.cacheHitRatio).toFixed(2)),
    }));
  }

  async getQueryDetail(params: {
    organizationId: string;
    queryId: string;
    startTime: Date;
    endTime: Date;
  }): Promise<RDSPostgreSQLQueryRecord | null> {
    const { organizationId, queryId, startTime, endTime } = params;

    const query = `
      SELECT
        timestamp,
        instance_id AS instanceId,
        db_instance_identifier AS dbInstanceIdentifier,
        query_id AS queryId,
        query_text AS queryText,
        fingerprint,
        db_name AS dbName,
        user_name AS userName,
        calls,
        total_exec_time_ms AS totalExecTimeMs,
        mean_exec_time_ms AS meanExecTimeMs,
        min_exec_time_ms AS minExecTimeMs,
        max_exec_time_ms AS maxExecTimeMs,
        rows,
        shared_blks_hit AS sharedBlksHit,
        shared_blks_read AS sharedBlksRead,
        (blk_read_time_ms + blk_write_time_ms) AS totalIOTimeMs,
        if((shared_blks_hit + shared_blks_read) > 0,
          shared_blks_hit / (shared_blks_hit + shared_blks_read) * 100,
          100) AS cacheHitRatio
      FROM ${this.q(this.BASE_TABLE)}
      WHERE organization_id = {organizationId:String}
        AND query_id = {queryId:String}
        AND timestamp >= parseDateTime64BestEffort({fromTime:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({toTime:String}, 3)
      ORDER BY timestamp DESC
      LIMIT 1
    `;

    const result = await this.clickhouse.getClient().query({
      query,
      query_params: {
        organizationId,
        queryId,
        fromTime: startTime.toISOString(),
        toTime: endTime.toISOString(),
      },
      format: "JSONEachRow",
    });

    const rows = (await result.json()) as Array<Record<string, string | number>>;
    if (rows.length === 0) return null;

    const r = rows[0];
    return {
      timestamp: String(r.timestamp),
      instanceId: String(r.instanceId),
      dbInstanceIdentifier: String(r.dbInstanceIdentifier),
      queryId: String(r.queryId),
      queryText: String(r.queryText),
      fingerprint: String(r.fingerprint ?? ""),
      dbName: String(r.dbName ?? ""),
      userName: String(r.userName ?? ""),
      calls: Number(r.calls),
      totalExecTimeMs: Number(r.totalExecTimeMs),
      meanExecTimeMs: Number(r.meanExecTimeMs),
      minExecTimeMs: Number(r.minExecTimeMs),
      maxExecTimeMs: Number(r.maxExecTimeMs),
      rows: Number(r.rows),
      sharedBlksHit: Number(r.sharedBlksHit),
      sharedBlksRead: Number(r.sharedBlksRead),
      totalIOTimeMs: Number(r.totalIOTimeMs),
      cacheHitRatio: Number(Number(r.cacheHitRatio).toFixed(2)),
    };
  }

  async getQueryTrend(params: {
    organizationId: string;
    queryId: string;
    startTime: Date;
    endTime: Date;
    intervalMinutes?: number;
  }): Promise<
    Array<{
      timestamp: string;
      calls: number;
      meanExecTimeMs: number;
      totalExecTimeMs: number;
    }>
  > {
    const { organizationId, queryId, startTime, endTime, intervalMinutes } =
      params;

    const intervalSeconds = (intervalMinutes ?? 5) * 60;

    const query = `
      SELECT
        toStartOfInterval(timestamp, INTERVAL ${intervalSeconds} second) AS bucket,
        sum(calls) AS calls,
        avg(mean_exec_time_ms) AS mean_exec_time_ms,
        sum(total_exec_time_ms) AS total_exec_time_ms
      FROM ${this.q(this.BASE_TABLE)}
      WHERE organization_id = {organizationId:String}
        AND query_id = {queryId:String}
        AND timestamp >= parseDateTime64BestEffort({fromTime:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({toTime:String}, 3)
      GROUP BY bucket
      ORDER BY bucket ASC
    `;

    const result = await this.clickhouse.getClient().query({
      query,
      query_params: {
        organizationId,
        queryId,
        fromTime: startTime.toISOString(),
        toTime: endTime.toISOString(),
      },
      format: "JSONEachRow",
    });

    const rows = (await result.json()) as Array<Record<string, string | number>>;
    return rows.map((r) => ({
      timestamp: String(r.bucket),
      calls: Number(r.calls),
      meanExecTimeMs: Number(Number(r.mean_exec_time_ms).toFixed(4)),
      totalExecTimeMs: Number(r.total_exec_time_ms),
    }));
  }
}
