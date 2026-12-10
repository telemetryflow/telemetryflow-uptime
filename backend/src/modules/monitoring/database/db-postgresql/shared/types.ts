/**
 * Database Monitoring - Shared TypeScript Types
 *
 * Common interfaces used across the PostgreSQL database monitoring module.
 */

// ============================================================================
// Connection Configuration
// ============================================================================

export interface ConnectionConfig {
  /** Database host */
  host: string;
  /** Database port */
  port: number;
  /** Database user */
  username: string;
  /** Encrypted password */
  encryptedPassword?: string;
  /** Default database to connect to */
  databaseName?: string;
  /** Whether TLS is enabled */
  tlsEnabled: boolean;
  /** TLS CA certificate (path or content) */
  tlsCaCert?: string;
  /** TLS client certificate */
  tlsClientCert?: string;
  /** TLS client key */
  tlsClientKey?: string;
  /** SSL mode (disable, require, verify-ca, verify-full) */
  sslMode?: 'disable' | 'require' | 'verify-ca' | 'verify-full';
  /** Connection timeout in seconds */
  connectTimeoutSeconds?: number;
  /** Maximum number of connections in pool */
  maxPoolSize?: number;
}

// ============================================================================
// Collection Configuration
// ============================================================================

export interface CollectionConfig {
  /** Metrics collection interval in seconds */
  metricsIntervalSeconds: number;
  /** Query statistics collection interval in seconds */
  queryStatsIntervalSeconds: number;
  /** Table statistics collection interval in seconds */
  tableStatsIntervalSeconds: number;
  /** Whether query text collection is enabled */
  collectQueryText: boolean;
  /** Maximum query text length to store */
  maxQueryTextLength: number;
  /** Whether to collect EXPLAIN plans for slow queries */
  collectExplainPlans: boolean;
  /** Slow query threshold in milliseconds */
  slowQueryThresholdMs: number;
  /** List of databases to include (empty = all) */
  includeDatabases: string[];
  /** List of databases to exclude */
  excludeDatabases: string[];
  /** List of schemas to exclude */
  excludeSchemas: string[];
  /** Whether to collect system table stats */
  collectSystemTables: boolean;
}

// ============================================================================
// Instance Metadata
// ============================================================================

export interface InstanceMetadata {
  /** PostgreSQL version string */
  version?: string;
  /** PostgreSQL major version number */
  versionMajor?: number;
  /** PostgreSQL minor version number */
  versionMinor?: number;
  /** Operating system */
  os?: string;
  /** Architecture */
  architecture?: string;
  /** Total CPU cores */
  cpuCores?: number;
  /** Total memory in bytes */
  totalMemoryBytes?: number;
  /** Server start time */
  serverStartTime?: string;
  /** Whether pg_stat_statements is available */
  pgStatStatementsAvailable?: boolean;
  /** Whether pg_stat_wal is available (PG14+) */
  pgStatWalAvailable?: boolean;
  /** Configured max connections */
  maxConnections?: number;
  /** Shared buffers setting */
  sharedBuffersBytes?: number;
  /** Effective cache size */
  effectiveCacheSizeBytes?: number;
  /** Whether it is a primary/standby */
  isPrimary?: boolean;
  /** Replication role */
  replicationRole?: 'primary' | 'standby' | 'none';
}

// ============================================================================
// Metric Types
// ============================================================================

export interface PostgreSQLMetric {
  /** Timestamp of the metric */
  timestamp: Date;
  /** Instance ID */
  instanceId: string;
  /** Instance host */
  instanceHost: string;
  /** Database name */
  dbname: string;
  /** Metric name */
  metricName: string;
  /** Metric value */
  value: number;
  /** Additional labels */
  labels: Record<string, string>;
  /** Organization ID */
  organizationId: string;
  /** Workspace ID */
  workspaceId: string;
  /** Tenant ID */
  tenantId: string;
}

export interface PostgreSQLQueryStat {
  /** Timestamp */
  timestamp: Date;
  /** Instance ID */
  instanceId: string;
  /** Database name */
  dbname: string;
  /** Query ID from pg_stat_statements */
  queryid: number;
  /** Normalized query fingerprint */
  fingerprint: string;
  /** Full query text */
  queryText: string;
  /** User who executed the query */
  usename: string;
  /** Number of times executed */
  calls: number;
  /** Total execution time in ms */
  totalExecTimeMs: number;
  /** Min execution time in ms */
  minExecTimeMs: number;
  /** Max execution time in ms */
  maxExecTimeMs: number;
  /** Mean execution time in ms */
  meanExecTimeMs: number;
  /** Stddev execution time in ms */
  stddevExecTimeMs: number;
  /** Rows affected */
  rows: number;
  /** Shared blocks hit */
  sharedBlksHit: number;
  /** Shared blocks read */
  sharedBlksRead: number;
  /** Shared blocks dirtied */
  sharedBlksDirtied: number;
  /** Shared blocks written */
  sharedBlksWritten: number;
  /** Local blocks hit */
  localBlksHit: number;
  /** Local blocks read */
  localBlksRead: number;
  /** Temp blocks read */
  tempBlksRead: number;
  /** Temp blocks written */
  tempBlksWritten: number;
  /** Block read time in ms */
  blkReadTimeMs: number;
  /** Block write time in ms */
  blkWriteTimeMs: number;
  /** WAL records */
  walRecords: number;
  /** WAL FPI */
  walFpi: number;
  /** WAL bytes */
  walBytes: number;
  /** Organization ID */
  organizationId: string;
  /** Workspace ID */
  workspaceId: string;
  /** Tenant ID */
  tenantId: string;
}

export interface PostgreSQLTableStat {
  /** Timestamp */
  timestamp: Date;
  /** Instance ID */
  instanceId: string;
  /** Database name */
  dbname: string;
  /** Schema name */
  schemaname: string;
  /** Table name */
  tablename: string;
  /** Sequential scans */
  seqScan: number;
  /** Sequential tuples read */
  seqTupRead: number;
  /** Index scans */
  idxScan: number;
  /** Index tuples fetched */
  idxTupFetch: number;
  /** Tuples inserted */
  nTupIns: number;
  /** Tuples updated */
  nTupUpd: number;
  /** Tuples deleted */
  nTupDel: number;
  /** HOT updates */
  nTupHotUpd: number;
  /** Live tuples */
  nLiveTup: number;
  /** Dead tuples */
  nDeadTup: number;
  /** Table size in bytes */
  tableSizeBytes: number;
  /** Total size (with indexes) in bytes */
  totalSizeBytes: number;
  /** Bloat percentage */
  bloatPct: number;
  /** Bloat bytes */
  bloatBytes: number;
  /** Last vacuum time */
  lastVacuum: Date | null;
  /** Last autovacuum time */
  lastAutovacuum: Date | null;
  /** Last analyze time */
  lastAnalyze: Date | null;
  /** Last autoanalyze time */
  lastAutoanalyze: Date | null;
  /** Organization ID */
  organizationId: string;
  /** Workspace ID */
  workspaceId: string;
  /** Tenant ID */
  tenantId: string;
}
