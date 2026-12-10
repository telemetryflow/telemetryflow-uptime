import { Injectable, Logger } from '@nestjs/common';
import { ClickHouseService } from '@/shared/clickhouse/clickhouse.service';
import {
  IPostgresTableStatsRepository,
  POSTGRES_TABLE_STATS_REPOSITORY,
} from '../../../domain/repositories/IPostgresTableStatsRepository';
import { PostgreSQLTableStat } from '../../../shared/types';

/**
 * Maps a ClickHouse snake_case row to a PostgreSQLTableStat domain type.
 */
function rowToTableStat(row: Record<string, unknown>): PostgreSQLTableStat {
  return {
    timestamp: new Date(String(row.timestamp ?? '')),
    instanceId: String(row.instance_id ?? ''),
    dbname: String(row.dbname ?? ''),
    schemaname: String(row.schemaname ?? ''),
    tablename: String(row.tablename ?? ''),
    seqScan: Number(row.seq_scan ?? 0),
    seqTupRead: Number(row.seq_tup_read ?? 0),
    idxScan: Number(row.idx_scan ?? 0),
    idxTupFetch: Number(row.idx_tup_fetch ?? 0),
    nTupIns: Number(row.n_tup_ins ?? 0),
    nTupUpd: Number(row.n_tup_upd ?? 0),
    nTupDel: Number(row.n_tup_del ?? 0),
    nTupHotUpd: Number(row.n_tup_hot_upd ?? 0),
    nLiveTup: Number(row.n_live_tup ?? 0),
    nDeadTup: Number(row.n_dead_tup ?? 0),
    tableSizeBytes: Number(row.table_size_bytes ?? 0),
    totalSizeBytes: Number(row.total_size_bytes ?? 0),
    bloatPct: Number(row.bloat_pct ?? 0),
    bloatBytes: Number(row.bloat_bytes ?? 0),
    lastVacuum: row.last_vacuum ? new Date(String(row.last_vacuum)) : null,
    lastAutovacuum: row.last_autovacuum ? new Date(String(row.last_autovacuum)) : null,
    lastAnalyze: row.last_analyze ? new Date(String(row.last_analyze)) : null,
    lastAutoanalyze: row.last_autoanalyze ? new Date(String(row.last_autoanalyze)) : null,
    organizationId: String(row.organization_id ?? ''),
    workspaceId: String(row.workspace_id ?? ''),
    tenantId: String(row.tenant_id ?? ''),
  };
}

/**
 * Maps a domain PostgreSQLTableStat to a ClickHouse-compatible row.
 */
function statToRow(stat: PostgreSQLTableStat): Record<string, unknown> {
  return {
    timestamp: stat.timestamp instanceof Date
      ? stat.timestamp.toISOString().replace('T', ' ').replace('Z', '')
      : String(stat.timestamp),
    instance_id: stat.instanceId,
    dbname: stat.dbname,
    schemaname: stat.schemaname,
    tablename: stat.tablename,
    seq_scan: stat.seqScan,
    seq_tup_read: stat.seqTupRead,
    idx_scan: stat.idxScan,
    idx_tup_fetch: stat.idxTupFetch,
    n_tup_ins: stat.nTupIns,
    n_tup_upd: stat.nTupUpd,
    n_tup_del: stat.nTupDel,
    n_tup_hot_upd: stat.nTupHotUpd,
    n_live_tup: stat.nLiveTup,
    n_dead_tup: stat.nDeadTup,
    table_size_bytes: stat.tableSizeBytes,
    total_size_bytes: stat.totalSizeBytes,
    bloat_pct: stat.bloatPct,
    bloat_bytes: stat.bloatBytes,
    last_vacuum: stat.lastVacuum
      ? stat.lastVacuum.toISOString().replace('T', ' ').replace('Z', '')
      : null,
    last_autovacuum: stat.lastAutovacuum
      ? stat.lastAutovacuum.toISOString().replace('T', ' ').replace('Z', '')
      : null,
    last_analyze: stat.lastAnalyze
      ? stat.lastAnalyze.toISOString().replace('T', ' ').replace('Z', '')
      : null,
    last_autoanalyze: stat.lastAutoanalyze
      ? stat.lastAutoanalyze.toISOString().replace('T', ' ').replace('Z', '')
      : null,
    organization_id: stat.organizationId,
    workspace_id: stat.workspaceId,
    tenant_id: stat.tenantId,
  };
}

@Injectable()
export class PostgresTableStatsRepository implements IPostgresTableStatsRepository {
  private readonly logger = new Logger(PostgresTableStatsRepository.name);

  constructor(private readonly ch: ClickHouseService) {}

  async insertBatch(stats: PostgreSQLTableStat[]): Promise<void> {
    if (stats.length === 0) return;

    const rows = stats.map(statToRow);
    try {
      await this.ch.getClient().insert({
        table: this.ch.qualifyTable('db_postgresql_table_stats'),
        values: rows,
        format: 'JSONEachRow',
      });
    } catch (error) {
      this.logger.error(
        `Failed to insert table stats batch: ${(error as Error).message}`,
        (error as Error).stack,
      );
      throw error;
    }
  }

  async getTableStats(params: {
    instanceId: string;
    organizationId: string;
    startTime: Date;
    endTime: Date;
    dbname?: string;
    schemaname?: string;
    limit?: number;
  }): Promise<PostgreSQLTableStat[]> {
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
      qLimit: params.limit ?? 100,
    };

    if (params.dbname) {
      conditions.push(`dbname = {dbname:String}`);
      queryParams.dbname = params.dbname;
    }

    if (params.schemaname) {
      conditions.push(`schemaname = {schemaname:String}`);
      queryParams.schemaname = params.schemaname;
    }

    const query = `
      SELECT *
      FROM ${db}.db_postgresql_table_stats
      WHERE ${conditions.join(' AND ')}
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
      return rows.map(rowToTableStat);
    } catch (error) {
      this.logger.error(
        `Failed to query table stats: ${(error as Error).message}`,
        (error as Error).stack,
      );
      throw error;
    }
  }

  async getIndexStats(params: {
    instanceId: string;
    organizationId: string;
    startTime: Date;
    endTime: Date;
    dbname?: string;
    limit?: number;
  }): Promise<
    Array<{
      schemaname: string;
      tablename: string;
      seqScan: number;
      idxScan: number;
      seqTupRead: number;
      idxTupFetch: number;
    }>
  > {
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
      qLimit: params.limit ?? 50,
    };

    if (params.dbname) {
      conditions.push(`dbname = {dbname:String}`);
      queryParams.dbname = params.dbname;
    }

    const query = `
      SELECT
        schemaname,
        tablename,
        sum(seq_scan) AS seqScan,
        sum(idx_scan) AS idxScan,
        sum(seq_tup_read) AS seqTupRead,
        sum(idx_tup_fetch) AS idxTupFetch
      FROM ${db}.db_postgresql_table_stats
      WHERE ${conditions.join(' AND ')}
      GROUP BY schemaname, tablename
      ORDER BY seqScan DESC
      LIMIT {qLimit:UInt32}
    `;

    try {
      const result = await this.ch.getClient().query({
        query,
        query_params: queryParams,
        format: 'JSONEachRow',
      });
      const rows = (await result.json()) as Record<string, unknown>[];
      return rows.map((r) => ({
        schemaname: String(r.schemaname ?? ''),
        tablename: String(r.tablename ?? ''),
        seqScan: Number(r.seqScan ?? 0),
        idxScan: Number(r.idxScan ?? 0),
        seqTupRead: Number(r.seqTupRead ?? 0),
        idxTupFetch: Number(r.idxTupFetch ?? 0),
      }));
    } catch (error) {
      this.logger.error(
        `Failed to query index stats: ${(error as Error).message}`,
        (error as Error).stack,
      );
      throw error;
    }
  }
}
