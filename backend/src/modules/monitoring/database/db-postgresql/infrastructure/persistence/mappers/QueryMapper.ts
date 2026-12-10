import { PostgreSQLQueryStat } from '../../../shared/types';

/**
 * ClickHouse row shape for db_postgresql_queries.
 */
export interface QueryRow {
  timestamp: string;
  instance_id: string;
  dbname: string;
  queryid: number;
  fingerprint: string;
  query_text: string;
  usename: string;
  calls: number;
  total_exec_time_ms: number;
  min_exec_time_ms: number;
  max_exec_time_ms: number;
  mean_exec_time_ms: number;
  stddev_exec_time_ms: number;
  rows: number;
  shared_blks_hit: number;
  shared_blks_read: number;
  shared_blks_dirtied: number;
  shared_blks_written: number;
  local_blks_hit: number;
  local_blks_read: number;
  temp_blks_read: number;
  temp_blks_written: number;
  blk_read_time_ms: number;
  blk_write_time_ms: number;
  wal_records: number;
  wal_fpi: number;
  wal_bytes: number;
  organization_id: string;
  workspace_id: string;
  tenant_id: string;
}

/**
 * QueryMapper
 *
 * Transforms between domain query stat types and ClickHouse row format.
 */
export class QueryMapper {
  /**
   * Convert a domain PostgreSQLQueryStat to a ClickHouse-compatible row.
   */
  static toRow(stat: PostgreSQLQueryStat): QueryRow {
    return {
      timestamp: stat.timestamp instanceof Date
        ? stat.timestamp.toISOString().replace('T', ' ').replace('Z', '')
        : String(stat.timestamp),
      instance_id: stat.instanceId,
      dbname: stat.dbname,
      queryid: stat.queryid,
      fingerprint: stat.fingerprint,
      query_text: stat.queryText,
      usename: stat.usename,
      calls: stat.calls,
      total_exec_time_ms: stat.totalExecTimeMs,
      min_exec_time_ms: stat.minExecTimeMs,
      max_exec_time_ms: stat.maxExecTimeMs,
      mean_exec_time_ms: stat.meanExecTimeMs,
      stddev_exec_time_ms: stat.stddevExecTimeMs,
      rows: stat.rows,
      shared_blks_hit: stat.sharedBlksHit,
      shared_blks_read: stat.sharedBlksRead,
      shared_blks_dirtied: stat.sharedBlksDirtied,
      shared_blks_written: stat.sharedBlksWritten,
      local_blks_hit: stat.localBlksHit,
      local_blks_read: stat.localBlksRead,
      temp_blks_read: stat.tempBlksRead,
      temp_blks_written: stat.tempBlksWritten,
      blk_read_time_ms: stat.blkReadTimeMs,
      blk_write_time_ms: stat.blkWriteTimeMs,
      wal_records: stat.walRecords,
      wal_fpi: stat.walFpi,
      wal_bytes: stat.walBytes,
      organization_id: stat.organizationId,
      workspace_id: stat.workspaceId,
      tenant_id: stat.tenantId,
    };
  }

  /**
   * Convert a batch of query stats to ClickHouse rows.
   */
  static toRows(stats: PostgreSQLQueryStat[]): QueryRow[] {
    return stats.map((s) => QueryMapper.toRow(s));
  }

  /**
   * Convert a ClickHouse query result row back to domain type.
   */
  static rowToQueryStat(row: Record<string, unknown>): PostgreSQLQueryStat {
    return {
      timestamp: new Date(String(row.timestamp ?? '')),
      instanceId: String(row.instance_id ?? ''),
      dbname: String(row.dbname ?? ''),
      queryid: Number(row.queryid ?? 0),
      fingerprint: String(row.fingerprint ?? ''),
      queryText: String(row.query_text ?? ''),
      usename: String(row.usename ?? ''),
      calls: Number(row.calls ?? 0),
      totalExecTimeMs: Number(row.total_exec_time_ms ?? 0),
      minExecTimeMs: Number(row.min_exec_time_ms ?? 0),
      maxExecTimeMs: Number(row.max_exec_time_ms ?? 0),
      meanExecTimeMs: Number(row.mean_exec_time_ms ?? 0),
      stddevExecTimeMs: Number(row.stddev_exec_time_ms ?? 0),
      rows: Number(row.rows ?? 0),
      sharedBlksHit: Number(row.shared_blks_hit ?? 0),
      sharedBlksRead: Number(row.shared_blks_read ?? 0),
      sharedBlksDirtied: Number(row.shared_blks_dirtied ?? 0),
      sharedBlksWritten: Number(row.shared_blks_written ?? 0),
      localBlksHit: Number(row.local_blks_hit ?? 0),
      localBlksRead: Number(row.local_blks_read ?? 0),
      tempBlksRead: Number(row.temp_blks_read ?? 0),
      tempBlksWritten: Number(row.temp_blks_written ?? 0),
      blkReadTimeMs: Number(row.blk_read_time_ms ?? 0),
      blkWriteTimeMs: Number(row.blk_write_time_ms ?? 0),
      walRecords: Number(row.wal_records ?? 0),
      walFpi: Number(row.wal_fpi ?? 0),
      walBytes: Number(row.wal_bytes ?? 0),
      organizationId: String(row.organization_id ?? ''),
      workspaceId: String(row.workspace_id ?? ''),
      tenantId: String(row.tenant_id ?? ''),
    };
  }
}
