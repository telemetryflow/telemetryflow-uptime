/**
 * Hyper-Realistic Mock Data — Database Monitoring
 * 
 * Generates realistic time-series metrics, instance data, and query analytics
 * for all 13 supported database types. Metric names match the actual TFO-Agent
 * collector output for seamless mock↔real switching.
 * 
 * Database types: PostgreSQL, MySQL, ClickHouse, MongoDB, MSSQL, MariaDB,
 * Percona, CockroachDB, TimescaleDB, SQLite3, RDS PostgreSQL, RDS MySQL, Aurora
 */

// ─── Types ─────────────────────────────────────────────────────────────────────

export interface MockDbInstance {
  id: string;
  name: string;
  displayName: string;
  type: string;
  host: string;
  port: number;
  version: string;
  status: "healthy" | "degraded" | "unreachable";
  provider: string;
  region?: string;
  engine?: string;
  dbname?: string;
  lastSeenAt: string;
  tags: Record<string, string>;
}

export interface MockMetricPoint {
  timestamp: string;
  metricName: string;
  value: number;
  labels: Record<string, string>;
}

export interface MockQueryStat {
  queryId: string;
  fingerprint: string;
  calls: number;
  totalExecTimeMs: number;
  meanExecTimeMs: number;
  maxExecTimeMs: number;
  rows: number;
  cacheHitPct: number;
}

// ─── Time-Series Generator ─────────────────────────────────────────────────────

const NOW = Date.now();
const HOUR = 3600_000;
const DAY = 24 * HOUR;

/**
 * Generate realistic time-series with diurnal pattern + noise + occasional spikes.
 * Simulates real database load patterns (low at night, peaks during business hours).
 */
export function generateMetricSeries(
  metricName: string,
  instanceId: string,
  points: number,
  intervalMs: number,
  baseValue: number,
  amplitude: number,
  options?: {
    trend?: number;        // Linear trend per point (e.g., 0.001 for slow growth)
    noiseLevel?: number;   // 0-1, default 0.05
    spikeChance?: number;  // 0-1, probability of spike per point
    spikeMultiplier?: number; // How much to multiply during spike
    floor?: number;        // Minimum value
    ceil?: number;         // Maximum value
  },
): MockMetricPoint[] {
  const result: MockMetricPoint[] = [];
  const noise = options?.noiseLevel ?? 0.05;
  const spikeChance = options?.spikeChance ?? 0.005;
  const spikeMul = options?.spikeMultiplier ?? 3;
  const floor = options?.floor ?? 0;
  const ceil = options?.ceil ?? Infinity;

  for (let i = 0; i < points; i++) {
    const ts = new Date(NOW - (points - i) * intervalMs);
    const hourOfDay = ts.getHours();
    
    // Diurnal pattern: peak at 10am-4pm, low at 2am-6am
    const businessHourFactor = 0.4 + 0.6 * Math.max(0,
      Math.sin(((hourOfDay - 6) / 12) * Math.PI)
    );
    
    // Weekly pattern: slightly lower on weekends
    const dayOfWeek = ts.getDay();
    const weekendFactor = (dayOfWeek === 0 || dayOfWeek === 6) ? 0.7 : 1.0;
    
    // Linear trend
    const trendOffset = (options?.trend ?? 0) * i;
    
    // Random noise
    const noiseVal = (Math.random() - 0.5) * 2 * noise * baseValue;
    
    // Occasional spike
    const spike = Math.random() < spikeChance ? spikeMul : 1;
    
    let value = (baseValue + amplitude * businessHourFactor * weekendFactor + trendOffset + noiseVal) * spike;
    value = Math.max(floor, Math.min(ceil, value));
    
    result.push({
      timestamp: ts.toISOString(),
      metricName,
      value: Math.round(value * 100) / 100,
      labels: { instance_id: instanceId },
    });
  }
  
  return result;
}

// ─── Instance Definitions ──────────────────────────────────────────────────────

export const MOCK_DB_INSTANCES: MockDbInstance[] = [
  // PostgreSQL
  { id: "pg-prod-primary", name: "production-primary", displayName: "Production PostgreSQL Primary", type: "postgresql", host: "pg-prod-primary.internal", port: 5432, version: "16.2", status: "healthy", provider: "self-hosted", region: "ap-southeast-1", dbname: "telemetryflow_db", lastSeenAt: new Date(NOW - 5000).toISOString(), tags: { env: "production", role: "primary" } },
  { id: "pg-prod-replica", name: "production-replica-1", displayName: "Production PostgreSQL Replica", type: "postgresql", host: "pg-prod-replica.internal", port: 5432, version: "16.2", status: "healthy", provider: "self-hosted", region: "ap-southeast-1", dbname: "telemetryflow_db", lastSeenAt: new Date(NOW - 3000).toISOString(), tags: { env: "production", role: "replica" } },
  { id: "pg-staging", name: "staging-primary", displayName: "Staging PostgreSQL", type: "postgresql", host: "pg-staging.internal", port: 5432, version: "16.1", status: "degraded", provider: "self-hosted", region: "ap-southeast-1", dbname: "staging_db", lastSeenAt: new Date(NOW - 120000).toISOString(), tags: { env: "staging", role: "primary" } },
  
  // MySQL
  { id: "mysql-prod", name: "mysql-production", displayName: "Production MySQL Primary", type: "mysql", host: "mysql-prod.internal", port: 3306, version: "8.0.36", status: "healthy", provider: "self-hosted", region: "ap-southeast-1", dbname: "production", lastSeenAt: new Date(NOW - 2000).toISOString(), tags: { env: "production" } },
  { id: "mysql-analytics", name: "mysql-analytics", displayName: "Analytics MySQL Read Replica", type: "mysql", host: "mysql-analytics.internal", port: 3306, version: "8.0.36", status: "healthy", provider: "self-hosted", region: "ap-southeast-1", dbname: "analytics", lastSeenAt: new Date(NOW - 4000).toISOString(), tags: { env: "production", role: "analytics" } },
  
  // ClickHouse
  { id: "ch-prod", name: "clickhouse-production", displayName: "Production ClickHouse", type: "clickhouse", host: "clickhouse-prod.internal", port: 8123, version: "24.12", status: "healthy", provider: "self-hosted", region: "ap-southeast-1", dbname: "telemetryflow_db", lastSeenAt: new Date(NOW - 1000).toISOString(), tags: { env: "production", role: "telemetry" } },
  
  // MongoDB Community
  { id: "mongo-prod", name: "mongodb-production", displayName: "Production MongoDB", type: "mongodb", host: "mongo-prod.internal", port: 27017, version: "7.0.5", status: "healthy", provider: "self-hosted", region: "ap-southeast-1", dbname: "production", lastSeenAt: new Date(NOW - 3000).toISOString(), tags: { env: "production" } },
  
  // MSSQL
  { id: "mssql-prod", name: "mssql-production", displayName: "Production SQL Server", type: "mssql", host: "mssql-prod.internal", port: 1433, version: "2022", status: "healthy", provider: "self-hosted", region: "ap-southeast-1", dbname: "production", lastSeenAt: new Date(NOW - 2000).toISOString(), tags: { env: "production" } },
  
  // MariaDB
  { id: "mariadb-prod", name: "mariadb-production", displayName: "Production MariaDB", type: "mariadb", host: "mariadb-prod.internal", port: 3306, version: "11.3.2", status: "healthy", provider: "self-hosted", region: "ap-southeast-1", dbname: "production", lastSeenAt: new Date(NOW - 5000).toISOString(), tags: { env: "production" } },
  
  // CockroachDB
  { id: "crdb-prod", name: "cockroachdb-production", displayName: "Production CockroachDB", type: "cockroachdb", host: "crdb-prod.internal", port: 26257, version: "23.2", status: "healthy", provider: "self-hosted", region: "ap-southeast-1", dbname: "defaultdb", lastSeenAt: new Date(NOW - 2000).toISOString(), tags: { env: "production" } },
  
  // TimescaleDB
  { id: "tsdb-prod", name: "timescaledb-production", displayName: "Production TimescaleDB", type: "timescaledb", host: "tsdb-prod.internal", port: 5432, version: "16.2+2.14", status: "healthy", provider: "self-hosted", region: "ap-southeast-1", dbname: "timeseries", lastSeenAt: new Date(NOW - 3000).toISOString(), tags: { env: "production" } },
  
  // SQLite3
  { id: "sqlite-app", name: "sqlite-app-db", displayName: "Application SQLite3", type: "sqlite3", host: "localhost", port: 0, version: "3.45.1", status: "healthy", provider: "embedded", lastSeenAt: new Date(NOW - 10000).toISOString(), tags: { env: "production", role: "app-embedded" } },
  
  // AWS RDS PostgreSQL
  { id: "rds-pg-prod", name: "rds-postgresql-prod", displayName: "AWS RDS PostgreSQL Production", type: "postgresql", host: "rds-pg-prod.cluster-abc.ap-southeast-1.rds.amazonaws.com", port: 5432, version: "16.2", status: "healthy", provider: "aws-rds", region: "ap-southeast-1", dbname: "production", lastSeenAt: new Date(NOW - 1000).toISOString(), tags: { env: "production", cloud: "aws" } },
  
  // AWS RDS MySQL
  { id: "rds-mysql-prod", name: "rds-mysql-prod", displayName: "AWS RDS MySQL Production", type: "mysql", host: "rds-mysql-prod.cluster-xyz.ap-southeast-1.rds.amazonaws.com", port: 3306, version: "8.0.36", status: "healthy", provider: "aws-rds", region: "ap-southeast-1", dbname: "production", lastSeenAt: new Date(NOW - 2000).toISOString(), tags: { env: "production", cloud: "aws" } },
  
  // Aurora
  { id: "aurora-prod", name: "aurora-postgresql-prod", displayName: "Aurora PostgreSQL Production", type: "postgresql", host: "aurora-pg-prod.cluster-abc.ap-southeast-1.rds.amazonaws.com", port: 5432, version: "16.2", status: "healthy", provider: "aws-aurora", region: "ap-southeast-1", dbname: "production", lastSeenAt: new Date(NOW - 1000).toISOString(), tags: { env: "production", cloud: "aws" } },
];

// ─── Metric Definitions per DB Type ────────────────────────────────────────────

export interface MetricDef {
  name: string;
  base: number;
  amplitude: number;
  unit?: string;
  floor?: number;
  ceil?: number;
  spikeChance?: number;
  trend?: number;
}

export const DB_METRIC_DEFS: Record<string, MetricDef[]> = {
  postgresql: [
    { name: "db.postgresql.tps", base: 450, amplitude: 300, floor: 50 },
    { name: "db.postgresql.connections_active", base: 75, amplitude: 40, floor: 5, ceil: 200 },
    { name: "db.postgresql.connections_idle", base: 35, amplitude: 15, floor: 0 },
    { name: "db.postgresql.cache_hit_ratio", base: 99.2, amplitude: 0.5, floor: 95, ceil: 100 },
    { name: "db.postgresql.database_size_bytes", base: 34_000_000_000, amplitude: 1_000_000_000, trend: 50_000 },
    { name: "db.postgresql.dead_tuples", base: 1_200_000, amplitude: 500_000, floor: 0 },
    { name: "db.postgresql.block_read_time_ms", base: 12, amplitude: 8, floor: 0, spikeChance: 0.01 },
    { name: "db.postgresql.temp_bytes", base: 1024, amplitude: 4096, floor: 0, spikeChance: 0.02 },
    { name: "db.postgresql.replication_lag_bytes", base: 1024, amplitude: 2048, floor: 0 },
    { name: "db.postgresql.wal_rate_bytes", base: 5_242_880, amplitude: 2_097_152, floor: 0 },
    { name: "db.postgresql.locks_count", base: 12, amplitude: 8, floor: 0, spikeChance: 0.01 },
    { name: "db.postgresql.vacuum.live_tuples", base: 85000, amplitude: 30000, floor: 0 },
  ],
  mysql: [
    { name: "db.mysql.threads_connected", base: 85, amplitude: 40, floor: 5, ceil: 500 },
    { name: "db.mysql.queries_per_sec", base: 3200, amplitude: 1500, floor: 100 },
    { name: "db.mysql.bytes_sent", base: 50_000_000, amplitude: 20_000_000, floor: 0 },
    { name: "db.mysql.bytes_received", base: 80_000_000, amplitude: 30_000_000, floor: 0 },
    { name: "db.mysql.innodb_buffer_pool_hit_rate", base: 98.5, amplitude: 1, floor: 90, ceil: 100 },
    { name: "db.mysql.slow_queries", base: 5, amplitude: 15, floor: 0, spikeChance: 0.03 },
    { name: "db.mysql.connections_aborted", base: 0.5, amplitude: 2, floor: 0 },
    { name: "db.mysql.uptime_seconds", base: NOW / 1000 - 86400 * 45, amplitude: 0, trend: 1 },
  ],
  clickhouse: [
    { name: "db.clickhouse.query_count", base: 850, amplitude: 400, floor: 50 },
    { name: "db.clickhouse.bytes_read", base: 5_000_000_000, amplitude: 2_000_000_000, floor: 0 },
    { name: "db.clickhouse.rows_read", base: 45_000_000, amplitude: 20_000_000, floor: 0 },
    { name: "db.clickhouse.merge_count", base: 8, amplitude: 5, floor: 0 },
    { name: "db.clickhouse.cpu_usage", base: 35, amplitude: 25, floor: 0, ceil: 100 },
    { name: "db.clickhouse.memory_usage", base: 8_000_000_000, amplitude: 3_000_000_000, floor: 0 },
    { name: "db.clickhouse.disk_usage_bytes", base: 120_000_000_000, amplitude: 5_000_000_000, trend: 1_000_000 },
    { name: "db.clickhouse.replication_queue_size", base: 50, amplitude: 100, floor: 0, spikeChance: 0.02 },
  ],
  mongodb: [
    { name: "db.mongodb.connections.current", base: 120, amplitude: 50, floor: 5, ceil: 1000 },
    { name: "db.mongodb.opcounters.query", base: 8500, amplitude: 4000, floor: 100 },
    { name: "db.mongodb.opcounters.insert", base: 1200, amplitude: 600, floor: 0 },
    { name: "db.mongodb.opcounters.update", base: 450, amplitude: 200, floor: 0 },
    { name: "db.mongodb.opcounters.delete", base: 50, amplitude: 30, floor: 0 },
    { name: "db.mongodb.memory.resident", base: 4_500_000_000, amplitude: 1_500_000_000, floor: 0 },
    { name: "db.mongodb.asserts.regular", base: 0.1, amplitude: 0.5, floor: 0 },
  ],
  mssql: [
    { name: "db.mssql.batch_requests_per_sec", base: 2800, amplitude: 1200, floor: 50 },
    { name: "db.mssql.sql_compilations_per_sec", base: 45, amplitude: 20, floor: 0 },
    { name: "db.mssql.buffer_cache_hit_ratio", base: 99.0, amplitude: 0.5, floor: 90, ceil: 100 },
    { name: "db.mssql.page_life_expectancy", base: 4500, amplitude: 2000, floor: 0 },
    { name: "db.mssql.user_connections", base: 180, amplitude: 80, floor: 5, ceil: 2000 },
    { name: "db.mssql.locks_wait_time_ms", base: 15, amplitude: 25, floor: 0, spikeChance: 0.02 },
  ],
  mariadb: [
    { name: "db.mariadb.threads_connected", base: 65, amplitude: 30, floor: 5 },
    { name: "db.mariadb.queries_per_sec", base: 1800, amplitude: 800, floor: 50 },
    { name: "db.mariadb.innodb_buffer_pool_hit_rate", base: 97.8, amplitude: 1.5, floor: 90, ceil: 100 },
    { name: "db.mariadb.slow_queries", base: 2, amplitude: 8, floor: 0 },
    { name: "db.mariadb.binlog_cache_disk_use", base: 0.3, amplitude: 2, floor: 0 },
  ],
  cockroachdb: [
    { name: "db.cockroachdb.sql_queries_per_sec", base: 950, amplitude: 500, floor: 20 },
    { name: "db.cockroachdb.replicas", base: 1850, amplitude: 50, floor: 0 },
    { name: "db.cockroachdb.range_splits", base: 5, amplitude: 3, floor: 0 },
    { name: "db.cockroachdb.liveness_heartbeats", base: 3, amplitude: 0, floor: 0 },
    { name: "db.cockroachdb.storage_used_bytes", base: 45_000_000_000, amplitude: 2_000_000_000, trend: 500_000 },
  ],
  timescaledb: [
    { name: "db.timescaledb.hypertable_chunks", base: 450, amplitude: 5, trend: 0.01, floor: 0 },
    { name: "db.timescaledb.compression_ratio", base: 8.5, amplitude: 1.5, floor: 1 },
    { name: "db.timescaledb.inserts_per_sec", base: 12000, amplitude: 5000, floor: 100 },
    { name: "db.timescaleddb.disk_usage_bytes", base: 18_000_000_000, amplitude: 500_000_000, trend: 200_000 },
  ],
  sqlite3: [
    { name: "db.sqlite3.database_size_bytes", base: 450_000_000, amplitude: 5_000_000, trend: 1000 },
    { name: "db.sqlite3.page_cache_hit_rate", base: 99.5, amplitude: 0.3, floor: 95, ceil: 100 },
    { name: "db.sqlite3.queries_per_sec", base: 350, amplitude: 200, floor: 5 },
    { name: "db.sqlite3.wal_frames", base: 12000, amplitude: 5000, floor: 0 },
  ],
};

// ─── Slow Query Mock Data ──────────────────────────────────────────────────────

export const MOCK_SLOW_QUERIES: Record<string, MockQueryStat[]> = {
  postgresql: [
    { queryId: "-7482958341002572194", fingerprint: "SELECT * FROM orders WHERE user_id = $1 AND status = $2 ORDER BY created_at DESC LIMIT $3", calls: 15420, totalExecTimeMs: 284567, meanExecTimeMs: 18.46, maxExecTimeMs: 1250, rows: 452150, cacheHitPct: 98.7 },
    { queryId: "3829104736281947362", fingerprint: "SELECT u.*, o.* FROM users u JOIN orders o ON u.id = o.user_id WHERE o.created_at > $1", calls: 3215, totalExecTimeMs: 198234, meanExecTimeMs: 61.66, maxExecTimeMs: 3420, rows: 160750, cacheHitPct: 92.3 },
    { queryId: "-5829374651029384765", fingerprint: "UPDATE inventory SET stock = stock - $1 WHERE product_id = $2", calls: 12890, totalExecTimeMs: 156789, meanExecTimeMs: 12.17, maxExecTimeMs: 890, rows: 12890, cacheHitPct: 99.1 },
    { queryId: "7293847561029384756", fingerprint: "SELECT COUNT(*) FROM sessions WHERE expires_at > NOW()", calls: 25670, totalExecTimeMs: 123456, meanExecTimeMs: 4.81, maxExecTimeMs: 45, rows: 25670, cacheHitPct: 99.8 },
    { queryId: "-1928374650192837465", fingerprint: "INSERT INTO audit_log (action, user_id, metadata) VALUES ($1, $2, $3)", calls: 18945, totalExecTimeMs: 94567, meanExecTimeMs: 4.99, maxExecTimeMs: 120, rows: 18945, cacheHitPct: 99.5 },
  ],
  mysql: [
    { queryId: "digest-001", fingerprint: "SELECT * FROM users WHERE id = ?", calls: 15234, totalExecTimeMs: 45678, meanExecTimeMs: 3.0, maxExecTimeMs: 125, rows: 457020, cacheHitPct: 98.5 },
    { queryId: "digest-002", fingerprint: "SELECT o.*, u.name FROM orders o JOIN users u ON o.user_id = u.id WHERE o.created_at > ?", calls: 5420, totalExecTimeMs: 284500, meanExecTimeMs: 52.5, maxExecTimeMs: 1250, rows: 12500000, cacheHitPct: 85.2 },
    { queryId: "digest-003", fingerprint: "INSERT INTO audit_log (action, user_id, timestamp) VALUES (?, ?, NOW())", calls: 89010, totalExecTimeMs: 17802, meanExecTimeMs: 0.2, maxExecTimeMs: 12, rows: 0, cacheHitPct: 99.9 },
  ],
  clickhouse: [
    { queryId: "qfp-001", fingerprint: "SELECT toStartOfMonth(timestamp) AS month, count() AS cnt FROM events GROUP BY month ORDER BY month", calls: 1205, totalExecTimeMs: 36210, meanExecTimeMs: 30.0, maxExecTimeMs: 450, rows: 85000000, cacheHitPct: 95.0 },
    { queryId: "qfp-002", fingerprint: "INSERT INTO metrics_5m SELECT toStartOfFiveMinutes(time), service_name, avg(value) FROM metrics_raw GROUP BY time, service_name", calls: 720, totalExecTimeMs: 864000, meanExecTimeMs: 1200, maxExecTimeMs: 3500, rows: 7200000000, cacheHitPct: 0 },
  ],
};

// ─── Helper: Get Metrics for Instance ──────────────────────────────────────────

export function getMockMetricsForInstance(
  instanceId: string,
  dbType: string,
  from: Date,
  to: Date,
  stepSeconds: number,
): MockMetricPoint[] {
  const defs = DB_METRIC_DEFS[dbType] || DB_METRIC_DEFS.postgresql;
  const rangeMs = to.getTime() - from.getTime();
  const points = Math.min(Math.floor(rangeMs / (stepSeconds * 1000)), 500);
  const intervalMs = stepSeconds * 1000;
  
  const allPoints: MockMetricPoint[] = [];
  for (const def of defs) {
    const series = generateMetricSeries(def.name, instanceId, points, intervalMs, def.base, def.amplitude, {
      floor: def.floor,
      ceil: def.ceil,
      spikeChance: def.spikeChance,
      trend: def.name.includes("size") || def.name.includes("used") || def.name.includes("uptime") ? 1 : undefined,
    });
    allPoints.push(...series);
  }
  return allPoints;
}

// ─── Helper: Get Overview ──────────────────────────────────────────────────────

export function getMockOverview() {
  const total = MOCK_DB_INSTANCES.length;
  const healthy = MOCK_DB_INSTANCES.filter(i => i.status === "healthy").length;
  const degraded = MOCK_DB_INSTANCES.filter(i => i.status === "degraded").length;
  const unreachable = MOCK_DB_INSTANCES.filter(i => i.status === "unreachable").length;
  
  return {
    totalInstances: total,
    healthy,
    degraded,
    unreachable,
    unknown: 0,
    instances: MOCK_DB_INSTANCES.map(i => ({
      id: i.id,
      name: i.name,
      displayName: i.displayName,
      status: i.status,
      provider: i.provider,
      lastSeenAt: i.lastSeenAt,
    })),
  };
}
