import { PostgreSQLQueryStat } from '../../shared/types';

export const POSTGRES_QUERY_REPOSITORY = Symbol('POSTGRES_QUERY_REPOSITORY');

/**
 * Repository interface for PostgreSQL query statistics stored in ClickHouse.
 */
export interface IPostgresQueryRepository {
  /**
   * Insert a batch of query stat records into ClickHouse.
   */
  insertBatch(stats: PostgreSQLQueryStat[]): Promise<void>;

  /**
   * Get top-N queries by a specific metric (e.g. total_exec_time_ms, calls).
   */
  getTopQueries(params: {
    instanceId: string;
    organizationId: string;
    orderBy: keyof PostgreSQLQueryStat;
    startTime: Date;
    endTime: Date;
    limit?: number;
    dbname?: string;
  }): Promise<PostgreSQLQueryStat[]>;

  /**
   * Get detail for a specific query by its queryid.
   */
  getQueryDetail(params: {
    instanceId: string;
    organizationId: string;
    queryid: number;
    startTime: Date;
    endTime: Date;
  }): Promise<PostgreSQLQueryStat | null>;
}
