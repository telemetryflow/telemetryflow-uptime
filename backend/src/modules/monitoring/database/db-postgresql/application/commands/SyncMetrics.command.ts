import {
  PostgreSQLMetric,
  PostgreSQLQueryStat,
  PostgreSQLTableStat,
} from '../../shared/types';

/**
 * SyncMetrics Command
 *
 * Ingests a batch of metrics, query stats, and table stats from the
 * TelemetryFlow agent for a specific PostgreSQL instance. The handler
 * batch-inserts into ClickHouse, updates the instance status/last_seen_at,
 * evaluates alert thresholds, and publishes domain events for breaches.
 */

export class SyncMetricsCommand {
  constructor(
    public readonly instanceId: string,
    public readonly metrics: PostgreSQLMetric[],
    public readonly queries: PostgreSQLQueryStat[],
    public readonly tableStats: PostgreSQLTableStat[],
  ) {}
}
