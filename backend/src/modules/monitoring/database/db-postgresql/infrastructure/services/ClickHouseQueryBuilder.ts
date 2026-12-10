/**
 * ClickHouseQueryBuilder
 *
 * MV-aware time series query builder for PostgreSQL monitoring data.
 * Routes queries to the optimal materialized view based on the time range:
 *
 *   <= 6 hours   => raw table (db_postgresql_metrics)
 *   <= 48 hours  => 1m MV     (db_postgresql_metrics_1m_target)
 *   <= 30 days   => 1h MV     (db_postgresql_metrics_1h_target)
 *   > 30 days    => 1d MV     (db_postgresql_metrics_1d_target)
 */

export interface RollupResolution {
  /** Fully-qualified ClickHouse table name */
  table: string;
  /** Timestamp column in the resolved table */
  timestampCol: string;
  /** Whether this is a materialized view target table */
  isMaterializedView: boolean;
  /** Engine type for aggregation function selection */
  engineType: 'raw' | 'summing' | 'aggregating';
  /** MV interval in seconds (0 for raw) */
  intervalSeconds: number;

  /**
   * Build the time-bucket SELECT expression for this resolution.
   */
  timeBucketExpression(stepSeconds: number, alias?: string): string;

  /**
   * Build the value aggregation expression for this resolution.
   */
  valueExpression(aggType: string): string;
}

// ---------------------------------------------------------------------------
// MV-aware resolution for PostgreSQL metrics
// ---------------------------------------------------------------------------

class RawResolution implements RollupResolution {
  readonly table: string;
  readonly timestampCol = 'timestamp';
  readonly isMaterializedView = false;
  readonly engineType = 'raw' as const;
  readonly intervalSeconds = 0;
  readonly hasPercentiles = false;

  constructor(database: string) {
    this.table = `${database}.db_postgresql_metrics`;
  }

  timeBucketExpression(stepSeconds: number, alias = 'ts'): string {
    return `toStartOfInterval(timestamp, INTERVAL ${stepSeconds} SECOND) AS ${alias}`;
  }

  valueExpression(aggType: string): string {
    switch (aggType) {
      case 'sum':
        return 'sum(value)';
      case 'min':
        return 'min(value)';
      case 'max':
        return 'max(value)';
      case 'count':
        return 'count()';
      case 'avg':
      default:
        return 'avg(value)';
    }
  }
}

class SummingMVResolution implements RollupResolution {
  readonly table: string;
  readonly timestampCol = 'timestamp';
  readonly isMaterializedView = true;
  readonly engineType = 'summing' as const;
  readonly intervalSeconds: number;
  readonly hasPercentiles = false;

  constructor(database: string, intervalSeconds: number) {
    this.table = `${database}.db_postgresql_metrics_1m_target`;
    this.intervalSeconds = intervalSeconds;
  }

  timeBucketExpression(stepSeconds: number, alias = 'ts'): string {
    if (stepSeconds === this.intervalSeconds) {
      return `timestamp AS ${alias}`;
    }
    return `toStartOfInterval(timestamp, INTERVAL ${stepSeconds} SECOND) AS ${alias}`;
  }

  valueExpression(aggType: string): string {
    switch (aggType) {
      case 'sum':
        return 'sum(value)';
      case 'count':
        return 'count()';
      case 'avg':
      default:
        return 'avg(value)';
    }
  }
}

class AggregatingMVResolution implements RollupResolution {
  readonly table: string;
  readonly timestampCol = 'timestamp';
  readonly isMaterializedView = true;
  readonly engineType = 'aggregating' as const;
  readonly intervalSeconds: number;
  readonly hasPercentiles = false;
  private readonly suffix: string;

  constructor(database: string, suffix: string, intervalSeconds: number) {
    this.table = `${database}.db_postgresql_metrics_${suffix}_target`;
    this.suffix = suffix;
    this.intervalSeconds = intervalSeconds;
  }

  timeBucketExpression(stepSeconds: number, alias = 'ts'): string {
    if (stepSeconds === this.intervalSeconds) {
      return `timestamp AS ${alias}`;
    }
    return `toStartOfInterval(timestamp, INTERVAL ${stepSeconds} SECOND) AS ${alias}`;
  }

  valueExpression(aggType: string): string {
    // AggregatingMergeTree stores *State() columns -> query with *Merge()
    switch (aggType) {
      case 'avg':
        return 'avgMerge(avg_value)';
      case 'min':
        return 'minMerge(min_value)';
      case 'max':
        return 'maxMerge(max_value)';
      case 'sum':
        return 'sum(value)'; // not in AggregatingMT, fallback
      case 'p95':
        return 'quantileMerge(0.95)(p95_value)';
      case 'count':
        return 'countMerge(count_value)';
      default:
        return 'avgMerge(avg_value)';
    }
  }
}

export class ClickHouseQueryBuilder {
  private static readonly SIX_HOURS_MS = 6 * 60 * 60 * 1000;
  private static readonly FORTY_EIGHT_HOURS_MS = 48 * 60 * 60 * 1000;
  private static readonly THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

  /**
   * Resolve the optimal ClickHouse table for metrics time-series queries.
   *
   * Routing logic (based on time range duration):
   *   <= 6h   => raw (db_postgresql_metrics)
   *   <= 48h  => 1m SummingMergeTree MV (db_postgresql_metrics_1m_target)
   *   <= 30d  => 1h AggregatingMergeTree MV (db_postgresql_metrics_1h_target)
   *   > 30d   => 1d AggregatingMergeTree MV (db_postgresql_metrics_1d_target)
   */
  static resolveMetricsRollup(
    database: string,
    startMs: number,
    endMs: number,
    _stepSeconds: number,
  ): RollupResolution {
    const rangeMs = endMs - startMs;

    if (rangeMs <= ClickHouseQueryBuilder.SIX_HOURS_MS) {
      return new RawResolution(database);
    }

    if (rangeMs <= ClickHouseQueryBuilder.FORTY_EIGHT_HOURS_MS) {
      return new SummingMVResolution(database, 60);
    }

    if (rangeMs <= ClickHouseQueryBuilder.THIRTY_DAYS_MS) {
      return new AggregatingMVResolution(database, '1h', 3600);
    }

    return new AggregatingMVResolution(database, '1d', 86400);
  }

  /**
   * Compute the recommended aggregation step from a time range.
   *
   * | Time Range   | Interval | Seconds |
   * |--------------|----------|---------|
   * | <= 6h        | 1m       | 60      |
   * | <= 48h       | 5m       | 300     |
   * | <= 14d       | 1h       | 3600    |
   * | <= 30d       | 6h       | 21600   |
   * | > 30d        | 1d       | 86400   |
   */
  static recommendedStep(startMs: number, endMs: number): number {
    const durationMs = endMs - startMs;
    const HOUR = 3_600_000;
    const DAY = 86_400_000;

    if (durationMs <= 6 * HOUR) return 60;
    if (durationMs <= 48 * HOUR) return 300;
    if (durationMs <= 14 * DAY) return 3600;
    if (durationMs <= 30 * DAY) return 21600;
    return 86400;
  }
}
