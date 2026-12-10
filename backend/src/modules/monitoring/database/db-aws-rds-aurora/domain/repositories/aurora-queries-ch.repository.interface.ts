export interface AuroraQueryStat {
  timestamp: string;
  instanceId: string;
  organizationId: string;
  queryid: number;
  query: string;
  calls: number;
  totalExecTimeMs: number;
  meanExecTimeMs: number;
  minExecTimeMs: number;
  maxExecTimeMs: number;
  rows: number;
  sharedBlksHit: number;
  sharedBlksRead: number;
  dbname?: string;
  user?: string;
}

export const AURORA_QUERIES_CH_REPOSITORY = Symbol(
  "AURORA_QUERIES_CH_REPOSITORY",
);

/**
 * Repository interface for Aurora query statistics stored in ClickHouse.
 */
export interface IAuroraQueriesCHRepository {
  /**
   * Insert a batch of query stat records into ClickHouse.
   */
  insertBatch(stats: AuroraQueryStat[]): Promise<void>;

  /**
   * Get top-N queries by a specific metric field.
   */
  getTopQueries(params: {
    instanceId: string;
    organizationId: string;
    orderBy: keyof AuroraQueryStat;
    startTime: Date;
    endTime: Date;
    limit?: number;
    dbname?: string;
  }): Promise<AuroraQueryStat[]>;

  /**
   * Get detail for a specific query by its queryid.
   */
  getQueryDetail(params: {
    instanceId: string;
    organizationId: string;
    queryid: number;
    startTime: Date;
    endTime: Date;
  }): Promise<AuroraQueryStat | null>;

  /**
   * Get query execution trend over time for a specific query.
   */
  getQueryTrend(params: {
    instanceId: string;
    organizationId: string;
    queryid: number;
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
