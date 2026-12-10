export interface RDSPostgreSQLQueryInsert {
  timestamp: string;
  organization_id: string;
  workspace_id: string;
  instance_id: string;
  db_instance_identifier: string;
  query_id: string;
  query_text: string;
  fingerprint: string;
  db_name: string;
  user_name: string;
  calls: number;
  total_exec_time_ms: number;
  mean_exec_time_ms: number;
  min_exec_time_ms: number;
  max_exec_time_ms: number;
  rows: number;
  shared_blks_hit: number;
  shared_blks_read: number;
  shared_blks_dirtied: number;
  shared_blks_written: number;
  temp_blks_read: number;
  temp_blks_written: number;
  blk_read_time_ms: number;
  blk_write_time_ms: number;
  wal_records: number;
  wal_fpi: number;
  wal_bytes: number;
}

export interface RDSPostgreSQLQueryRecord {
  timestamp: string;
  instanceId: string;
  dbInstanceIdentifier: string;
  queryId: string;
  queryText: string;
  fingerprint: string;
  dbName: string;
  userName: string;
  calls: number;
  totalExecTimeMs: number;
  meanExecTimeMs: number;
  minExecTimeMs: number;
  maxExecTimeMs: number;
  rows: number;
  sharedBlksHit: number;
  sharedBlksRead: number;
  totalIOTimeMs: number;
  cacheHitRatio: number;
}

export const RDS_POSTGRESQL_QUERIES_REPOSITORY = Symbol(
  "RDS_POSTGRESQL_QUERIES_REPOSITORY",
);

/**
 * Repository interface for RDS PostgreSQL query statistics stored in ClickHouse.
 */
export interface IRDSPostgreSQLQueriesRepository {
  /**
   * Insert a batch of query stat records into ClickHouse.
   */
  insertBatch(stats: RDSPostgreSQLQueryInsert[]): Promise<void>;

  /**
   * Get top-N queries by a specific metric field.
   */
  getTopQueries(params: {
    organizationId: string;
    instanceId?: string;
    dbInstanceIdentifier?: string;
    orderBy: keyof RDSPostgreSQLQueryRecord;
    startTime: Date;
    endTime: Date;
    limit?: number;
    dbName?: string;
  }): Promise<RDSPostgreSQLQueryRecord[]>;

  /**
   * Get detail for a specific query by its query ID.
   */
  getQueryDetail(params: {
    organizationId: string;
    queryId: string;
    startTime: Date;
    endTime: Date;
  }): Promise<RDSPostgreSQLQueryRecord | null>;

  /**
   * Get query execution trend over time for a specific query.
   */
  getQueryTrend(params: {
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
  >;
}
