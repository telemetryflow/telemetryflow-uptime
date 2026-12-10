/**
 * Database Monitoring - Shared Constants
 *
 * Metric namespace prefixes, thresholds, and configuration defaults
 * for PostgreSQL database monitoring.
 */

// ============================================================================
// Metric Namespace Prefixes
// ============================================================================

export const PG_METRIC_PREFIX = 'db.postgresql.';
export const PG_METRICS_NAMESPACE = {
  INSTANCE: `${PG_METRIC_PREFIX}instance`,
  DATABASE: `${PG_METRIC_PREFIX}database`,
  REPLICATION: `${PG_METRIC_PREFIX}replication`,
  BUFFERS: `${PG_METRIC_PREFIX}buffers`,
  LOCKS: `${PG_METRIC_PREFIX}locks`,
  TRANSACTIONS: `${PG_METRIC_PREFIX}transactions`,
  TABLE_IO: `${PG_METRIC_PREFIX}table_io`,
  WAL: `${PG_METRIC_PREFIX}wal`,
  BGWRITER: `${PG_METRIC_PREFIX}bgwriter`,
} as const;

// ============================================================================
// Default Collection Intervals (seconds)
// ============================================================================

export const DEFAULT_COLLECTION_INTERVALS = {
  /** Metrics collection interval */
  METRICS: 15,
  /** Query statistics collection interval */
  QUERIES: 60,
  /** Table statistics collection interval */
  TABLE_STATS: 300,
} as const;

// ============================================================================
// Alert Thresholds
// ============================================================================

export const DEFAULT_THRESHOLDS = {
  /** Connection usage percentage threshold */
  CONNECTION_USAGE_PCT: 80,
  /** Replication lag threshold in seconds */
  REPLICATION_LAG_SECONDS: 30,
  /** Deadlock count threshold per interval */
  DEADLOCK_COUNT: 1,
  /** Transaction rollback ratio threshold (percentage) */
  ROLLBACK_RATIO_PCT: 10,
  /** Buffer cache hit ratio minimum (percentage) */
  BUFFER_HIT_RATIO_MIN_PCT: 95,
  /** Table bloat percentage threshold */
  TABLE_BLOAT_PCT: 50,
  /** Query mean execution time threshold in ms */
  QUERY_MEAN_TIME_MS: 1000,
  /** Idle transaction timeout in seconds */
  IDLE_TRANSACTION_SECONDS: 300,
} as const;

// ============================================================================
// Database Instance Status
// ============================================================================

export const INSTANCE_STATUS = {
  ONLINE: 'online',
  OFFLINE: 'offline',
  UNKNOWN: 'unknown',
  WARNING: 'warning',
  UNREACHABLE: 'unreachable',
} as const;

export type InstanceStatus = (typeof INSTANCE_STATUS)[keyof typeof INSTANCE_STATUS];

// ============================================================================
// Database Provider Types
// ============================================================================

export const DATABASE_PROVIDER = {
  SELF_HOSTED: 'self_hosted',
  AWS_RDS: 'aws_rds',
  AWS_AURORA: 'aws_aurora',
  GCP_CLOUD_SQL: 'gcp_cloud_sql',
  AZURE_FLEXIBLE: 'azure_flexible',
  DIGITAL_OCEAN: 'digital_ocean',
  HEROKU: 'heroku',
  SUPABASE: 'supabase',
  NEON: 'neon',
  CRUNCHY_BRIDGE: 'crunchy_bridge',
  TEMBO: 'tembo',
  OTHER: 'other',
} as const;

export type DatabaseProvider = (typeof DATABASE_PROVIDER)[keyof typeof DATABASE_PROVIDER];
