import { PostgreSQLTableStat } from '../../shared/types';

export const POSTGRES_TABLE_STATS_REPOSITORY = Symbol('POSTGRES_TABLE_STATS_REPOSITORY');

/**
 * Repository interface for PostgreSQL table statistics stored in ClickHouse.
 */
export interface IPostgresTableStatsRepository {
  /**
   * Insert a batch of table stat records into ClickHouse.
   */
  insertBatch(stats: PostgreSQLTableStat[]): Promise<void>;

  /**
   * Get table-level statistics for an instance.
   */
  getTableStats(params: {
    instanceId: string;
    organizationId: string;
    startTime: Date;
    endTime: Date;
    dbname?: string;
    schemaname?: string;
    limit?: number;
  }): Promise<PostgreSQLTableStat[]>;

  /**
   * Get index usage statistics (derived from seq_scan vs idx_scan).
   */
  getIndexStats(params: {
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
  >;
}
