/**
 * Value Object representing a parsed PostgreSQL log entry from an RDS instance.
 */
export class PgLogEntry {
  constructor(
    public readonly timestamp: string,
    public readonly logLevel: string,
    public readonly pid: number,
    public readonly message: string,
    public readonly remoteHost?: string,
    public readonly database?: string,
    public readonly user?: string,
    public readonly detail?: string,
    public readonly hint?: string,
    public readonly query?: string,
    public readonly durationMs?: number,
  ) {}

  /**
   * Check if this is an error-level log entry.
   */
  get isError(): boolean {
    return this.logLevel === "ERROR" || this.logLevel === "FATAL" || this.logLevel === "PANIC";
  }

  /**
   * Check if this is a warning-level log entry.
   */
  get isWarning(): boolean {
    return this.logLevel === "WARNING";
  }

  /**
   * Check if this log entry is for a slow query.
   */
  get isSlowQuery(): boolean {
    return this.durationMs !== undefined && this.durationMs > 0;
  }

  /**
   * Check if this log entry contains a query.
   */
  get hasQuery(): boolean {
    return !!this.query;
  }

  /**
   * Severity classification for alerting.
   */
  get severity(): "critical" | "warning" | "info" {
    if (this.logLevel === "PANIC" || this.logLevel === "FATAL") return "critical";
    if (this.logLevel === "ERROR") return "critical";
    if (this.logLevel === "WARNING") return "warning";
    return "info";
  }

  /**
   * Convert to a flat record for ClickHouse insertion.
   */
  toInsertRecord(orgId: string, workspaceId: string, instanceId: string): Record<string, unknown> {
    return {
      timestamp: this.timestamp,
      organization_id: orgId,
      workspace_id: workspaceId,
      instance_id: instanceId,
      log_level: this.logLevel,
      pid: this.pid,
      message: this.message,
      remote_host: this.remoteHost ?? "",
      database: this.database ?? "",
      user: this.user ?? "",
      detail: this.detail ?? "",
      hint: this.hint ?? "",
      query: this.query ?? "",
      duration_ms: this.durationMs ?? 0,
      severity: this.severity,
    };
  }

  equals(other: PgLogEntry): boolean {
    return (
      this.timestamp === other.timestamp &&
      this.pid === other.pid &&
      this.message === other.message
    );
  }
}
