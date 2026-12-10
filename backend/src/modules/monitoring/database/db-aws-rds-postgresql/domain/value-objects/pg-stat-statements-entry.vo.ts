/**
 * Value Object representing a pg_stat_statements entry collected
 * from an RDS PostgreSQL instance via Performance Insights or
 * direct query.
 */
export class PgStatStatementsEntry {
  constructor(
    public readonly queryId: string,
    public readonly queryText: string,
    public readonly fingerprint: string,
    public readonly dbName: string,
    public readonly userName: string,
    public readonly calls: number,
    public readonly totalExecTimeMs: number,
    public readonly meanExecTimeMs: number,
    public readonly minExecTimeMs: number,
    public readonly maxExecTimeMs: number,
    public readonly rows: number,
    public readonly sharedBlksHit: number,
    public readonly sharedBlksRead: number,
    public readonly sharedBlksDirtied: number,
    public readonly sharedBlksWritten: number,
    public readonly tempBlksRead: number,
    public readonly tempBlksWritten: number,
    public readonly blkReadTimeMs: number,
    public readonly blkWriteTimeMs: number,
    public readonly walRecords: number,
    public readonly walFpi: number,
    public readonly walBytes: number,
    public readonly timestamp: Date,
  ) {}

  /**
   * Total I/O time (read + write) in milliseconds.
   */
  get totalIOTimeMs(): number {
    return this.blkReadTimeMs + this.blkWriteTimeMs;
  }

  /**
   * Cache hit ratio for shared blocks (0-100).
   */
  get cacheHitRatio(): number {
    const total = this.sharedBlksHit + this.sharedBlksRead;
    if (total === 0) return 100;
    return (this.sharedBlksHit / total) * 100;
  }

  /**
   * Whether this is a slow query (above threshold).
   */
  isSlow(thresholdMs: number = 1000): boolean {
    return this.meanExecTimeMs > thresholdMs;
  }

  /**
   * Rows per call ratio.
   */
  get rowsPerCall(): number {
    if (this.calls === 0) return 0;
    return this.rows / this.calls;
  }

  /**
   * Calls per second (assuming 5-minute collection interval).
   */
  get callsPerSecond(): number {
    // Assume 300s collection window
    return this.calls / 300;
  }

  /**
   * Convert to a flat record for ClickHouse insertion.
   */
  toInsertRecord(orgId: string, workspaceId: string, instanceId: string): Record<string, unknown> {
    return {
      timestamp: this.timestamp.toISOString(),
      organization_id: orgId,
      workspace_id: workspaceId,
      instance_id: instanceId,
      query_id: this.queryId,
      query_text: this.queryText,
      fingerprint: this.fingerprint,
      db_name: this.dbName,
      user_name: this.userName,
      calls: this.calls,
      total_exec_time_ms: this.totalExecTimeMs,
      mean_exec_time_ms: this.meanExecTimeMs,
      min_exec_time_ms: this.minExecTimeMs,
      max_exec_time_ms: this.maxExecTimeMs,
      rows: this.rows,
      shared_blks_hit: this.sharedBlksHit,
      shared_blks_read: this.sharedBlksRead,
      shared_blks_dirtied: this.sharedBlksDirtied,
      shared_blks_written: this.sharedBlksWritten,
      temp_blks_read: this.tempBlksRead,
      temp_blks_written: this.tempBlksWritten,
      blk_read_time_ms: this.blkReadTimeMs,
      blk_write_time_ms: this.blkWriteTimeMs,
      wal_records: this.walRecords,
      wal_fpi: this.walFpi,
      wal_bytes: this.walBytes,
    };
  }

  equals(other: PgStatStatementsEntry): boolean {
    return (
      this.queryId === other.queryId &&
      this.timestamp.getTime() === other.timestamp.getTime()
    );
  }
}
