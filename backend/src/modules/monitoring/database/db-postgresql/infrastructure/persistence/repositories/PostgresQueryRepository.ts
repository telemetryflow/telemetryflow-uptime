import { Injectable, Logger } from '@nestjs/common';
import { ClickHouseService } from '@/shared/clickhouse/clickhouse.service';
import {
  IPostgresQueryRepository,
  POSTGRES_QUERY_REPOSITORY,
} from '../../../domain/repositories/IPostgresQueryRepository';
import { PostgreSQLQueryStat } from '../../../shared/types';
import { QueryMapper } from '../mappers/QueryMapper';

@Injectable()
export class PostgresQueryRepository implements IPostgresQueryRepository {
  private readonly logger = new Logger(PostgresQueryRepository.name);

  constructor(private readonly ch: ClickHouseService) {}

  async insertBatch(stats: PostgreSQLQueryStat[]): Promise<void> {
    if (stats.length === 0) return;

    const rows = QueryMapper.toRows(stats);
    try {
      await this.ch.getClient().insert({
        table: this.ch.qualifyTable('db_postgresql_queries'),
        values: rows,
        format: 'JSONEachRow',
      });
    } catch (error) {
      this.logger.error(
        `Failed to insert query stats batch: ${(error as Error).message}`,
        (error as Error).stack,
      );
      throw error;
    }
  }

  async getTopQueries(params: {
    instanceId: string;
    organizationId: string;
    orderBy: keyof PostgreSQLQueryStat;
    startTime: Date;
    endTime: Date;
    limit?: number;
    dbname?: string;
  }): Promise<PostgreSQLQueryStat[]> {
    const db = this.ch.getDatabase();
    const conditions: string[] = [
      `instance_id = {instanceId:UUID}`,
      `organization_id = {organizationId:String}`,
      `timestamp >= parseDateTime64BestEffort({startTime:String}, 3)`,
      `timestamp <= parseDateTime64BestEffort({endTime:String}, 3)`,
    ];
    const queryParams: Record<string, string | number> = {
      instanceId: params.instanceId,
      organizationId: params.organizationId,
      startTime: params.startTime.toISOString(),
      endTime: params.endTime.toISOString(),
      qLimit: params.limit ?? 20,
    };

    if (params.dbname) {
      conditions.push(`dbname = {dbname:String}`);
      queryParams.dbname = params.dbname;
    }

    // Map domain field names to ClickHouse column names for ORDER BY
    const orderByMap: Record<string, string> = {
      totalExecTimeMs: 'total_exec_time_ms',
      meanExecTimeMs: 'mean_exec_time_ms',
      maxExecTimeMs: 'max_exec_time_ms',
      calls: 'calls',
      rows: 'rows',
      sharedBlksRead: 'shared_blks_read',
    };
    const orderByCol = orderByMap[params.orderBy as string] ?? 'total_exec_time_ms';

    const query = `
      SELECT
        period_start AS timestamp,
        agent_id AS instance_id,
        database_name AS dbname,
        query_id AS queryid,
        fingerprint,
        example AS query_text,
        username AS usename,
        m_query_time_cnt AS calls,
        m_query_time_sum AS total_exec_time_ms,
        m_query_time_min AS min_exec_time_ms,
        m_query_time_max AS max_exec_time_ms,
        m_query_time_sum / NULLIF(m_query_time_cnt, 0) AS mean_exec_time_ms,
        0 AS stddev_exec_time_ms,
        0 AS rows,
        0 AS shared_blks_hit,
        0 AS shared_blks_read,
        0 AS shared_blks_dirtied,
        0 AS shared_blks_written,
        0 AS local_blks_hit,
        0 AS local_blks_read,
        0 AS temp_blks_read,
        0 AS temp_blks_written,
        0 AS blk_read_time_ms,
        0 AS blk_write_time_ms,
        0 AS wal_records,
        0 AS wal_fpi,
        0 AS wal_bytes,
        organization_id,
        workspace_id,
        tenant_id
      FROM ${db}.qan_metrics
      WHERE organization_id = {organizationId:String}
        AND agent_type LIKE 'qan-postgresql%'
        AND period_start >= parseDateTime64BestEffort({startTime:String}, 3)
        AND period_start <= parseDateTime64BestEffort({endTime:String}, 3)
      ORDER BY ${orderByCol} DESC
      LIMIT {qLimit:UInt32}
    `;

    try {
      const result = await this.ch.getClient().query({
        query,
        query_params: queryParams,
        format: 'JSONEachRow',
      });
      const rows = (await result.json()) as Record<string, unknown>[];
      return rows.map((r) => QueryMapper.rowToQueryStat(r));
    } catch (error) {
      this.logger.error(
        `Failed to query top queries: ${(error as Error).message}`,
        (error as Error).stack,
      );
      throw error;
    }
  }

  async getQueryDetail(params: {
    instanceId: string;
    organizationId: string;
    queryid: number;
    startTime: Date;
    endTime: Date;
  }): Promise<PostgreSQLQueryStat | null> {
    const db = this.ch.getDatabase();
    const queryParams: Record<string, string | number> = {
      instanceId: params.instanceId,
      organizationId: params.organizationId,
      queryid: params.queryid,
      startTime: params.startTime.toISOString(),
      endTime: params.endTime.toISOString(),
      qLimit: 1,
    };

    const query = `
      SELECT
        timestamp, instance_id, dbname, queryid, fingerprint, query_text, usename,
        calls, total_exec_time_ms, min_exec_time_ms, max_exec_time_ms,
        mean_exec_time_ms, stddev_exec_time_ms, rows,
        shared_blks_hit, shared_blks_read, shared_blks_dirtied, shared_blks_written,
        local_blks_hit, local_blks_read,
        temp_blks_read, temp_blks_written,
        blk_read_time_ms, blk_write_time_ms,
        wal_records, wal_fpi, wal_bytes,
        organization_id, workspace_id, tenant_id
      FROM ${db}.db_postgresql_queries
      WHERE instance_id = {instanceId:UUID}
        AND organization_id = {organizationId:String}
        AND queryid = {queryid:Int64}
        AND timestamp >= parseDateTime64BestEffort({startTime:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({endTime:String}, 3)
      ORDER BY timestamp DESC
      LIMIT {qLimit:UInt32}
    `;

    try {
      const result = await this.ch.getClient().query({
        query,
        query_params: queryParams,
        format: 'JSONEachRow',
      });
      const rows = (await result.json()) as Record<string, unknown>[];
      if (rows.length === 0) return null;
      return QueryMapper.rowToQueryStat(rows[0]);
    } catch (error) {
      this.logger.error(
        `Failed to query query detail: ${(error as Error).message}`,
        (error as Error).stack,
      );
      throw error;
    }
  }
}
