import { iamClient } from './iam';
import { config } from '@/config';
import type {
  DatabaseInstance,
  PostgreSQLOverview,
  MetricTimeSeries,
  QueryPerformance,
  QueryExplain,
  TableStat,
  IndexStat,
  VacuumStatus,
  ReplicationStatus,
  LockInfo,
  CreateInstancePayload,
  UpdateInstancePayload,
  MetricsQueryParams,
  QueriesQueryParams,
  TablesQueryParams,
  IndexesQueryParams,
} from '@/types/db-monitoring-postgresql';

const BASE = '/db-monitoring/postgresql';

const DB_POSTGRESQL_ENDPOINTS = {
  instances: `${BASE}/instances`,
  instance: (id: string) => `${BASE}/instances/${id}`,
  testConnection: (id: string) => `${BASE}/instances/${id}/test-connection`,
  metrics: (id: string) => `${BASE}/instances/${id}/metrics`,
  queries: (id: string) => `${BASE}/instances/${id}/queries`,
  queryDetail: (id: string, queryid: string) => `${BASE}/instances/${id}/queries/${queryid}`,
  queryExplain: (id: string, queryid: string) => `${BASE}/instances/${id}/queries/${queryid}/explain`,
  tables: (id: string) => `${BASE}/instances/${id}/tables`,
  indexes: (id: string) => `${BASE}/instances/${id}/indexes`,
  vacuum: (id: string) => `${BASE}/instances/${id}/vacuum`,
  replication: (id: string) => `${BASE}/instances/${id}/replication`,
  locks: (id: string) => `${BASE}/instances/${id}/locks`,
  overview: `${BASE}/overview`,
};

// ---------------------------------------------------------------------------
// Mock data
// ---------------------------------------------------------------------------

const now = new Date();
const hourAgo = new Date(now.getTime() - 3600_000);

function generateTimeSeries(count: number, base: number, variance: number): Array<{ timestamp: string; value: number }> {
  return Array.from({ length: count }, (_, i) => ({
    timestamp: new Date(hourAgo.getTime() + i * 60_000).toISOString(),
    value: Math.max(0, base + (Math.random() - 0.5) * 2 * variance),
  }));
}

const mockInstances: DatabaseInstance[] = [
  {
    id: 'pg-inst-001',
    name: 'production-primary',
    displayName: 'Production PostgreSQL Primary',
    type: 'postgresql',
    host: 'pg-prod-primary.internal',
    port: 5432,
    version: '16.2',
    provider: 'aws-rds',
    region: 'us-east-1',
    status: 'healthy',
    connectionConfig: { host: 'pg-prod-primary.internal', port: 5432, user: 'monitor', dbname: 'platform', sslMode: 'require' },
    collectionConfig: { instanceInterval: 15, queryInterval: 60, tableInterval: 300 },
    lastSeenAt: now.toISOString(),
    metadata: { maxConnections: 200, sharedBuffers: '4GB', walLevel: 'replica' },
    tags: { environment: 'production', role: 'primary', team: 'platform' },
    organizationId: 'org-001',
    workspaceId: 'ws-001',
    createdAt: '2024-06-01T00:00:00Z',
    updatedAt: now.toISOString(),
  },
  {
    id: 'pg-inst-002',
    name: 'production-standby-1',
    displayName: 'Production PostgreSQL Standby 1',
    type: 'postgresql',
    host: 'pg-prod-standby-1.internal',
    port: 5432,
    version: '16.2',
    provider: 'aws-rds',
    region: 'us-east-1',
    status: 'healthy',
    connectionConfig: { host: 'pg-prod-standby-1.internal', port: 5432, user: 'monitor', dbname: 'platform', sslMode: 'require' },
    collectionConfig: { instanceInterval: 15, queryInterval: 60, tableInterval: 300 },
    lastSeenAt: now.toISOString(),
    metadata: { maxConnections: 200, sharedBuffers: '4GB', walLevel: 'replica' },
    tags: { environment: 'production', role: 'standby', team: 'platform' },
    organizationId: 'org-001',
    workspaceId: 'ws-001',
    createdAt: '2024-06-01T00:00:00Z',
    updatedAt: now.toISOString(),
  },
  {
    id: 'pg-inst-003',
    name: 'staging-db',
    displayName: 'Staging PostgreSQL',
    type: 'postgresql',
    host: 'pg-staging.internal',
    port: 5432,
    version: '15.6',
    provider: 'docker',
    region: 'us-east-1',
    status: 'degraded',
    connectionConfig: { host: 'pg-staging.internal', port: 5432, user: 'monitor', dbname: 'app_staging', sslMode: 'prefer' },
    collectionConfig: { instanceInterval: 30, queryInterval: 120, tableInterval: 600 },
    lastSeenAt: new Date(now.getTime() - 180_000).toISOString(),
    metadata: { maxConnections: 100, sharedBuffers: '1GB' },
    tags: { environment: 'staging', role: 'standalone', team: 'devops' },
    organizationId: 'org-001',
    workspaceId: 'ws-002',
    createdAt: '2024-09-15T00:00:00Z',
    updatedAt: new Date(now.getTime() - 180_000).toISOString(),
  },
];

const mockOverview: PostgreSQLOverview = {
  totalInstances: 3,
  healthyCount: 2,
  degradedCount: 1,
  unreachableCount: 0,
  aggregateTPS: 1425.7,
  activeConnections: 127,
  cacheHitRatio: 99.4,
  replicationLagSeconds: 0.023,
  totalDeadTuples: 1250000,
  xidAgePercent: 3.2,
  totalDatabaseSizeBytes: 107374182400,
  activeLocks: 14,
  topSlowQueries: [
    {
      queryid: 'pgq-001',
      fingerprint: 'SELECT * FROM orders WHERE user_id = $1 AND status = $2 ORDER BY created_at DESC',
      queryText: 'SELECT * FROM orders WHERE user_id = 12345 AND status = $2 ORDER BY created_at DESC LIMIT 50',
      calls: 8423,
      totalExecTimeMs: 284567.12,
      meanExecTimeMs: 33.83,
      maxExecTimeMs: 1250.45,
      rows: 421150,
      sharedBlksHitPct: 98.7,
      tempBlksWritten: 0,
    },
    {
      queryid: 'pgq-002',
      fingerprint: 'SELECT u.*, o.* FROM users u JOIN orders o ON u.id = o.user_id WHERE o.created_at > $1',
      queryText: 'SELECT u.*, o.* FROM users u JOIN orders o ON u.id = o.user_id WHERE o.created_at > $1',
      calls: 3215,
      totalExecTimeMs: 198234.56,
      meanExecTimeMs: 61.66,
      maxExecTimeMs: 3420.12,
      rows: 160750,
      sharedBlksHitPct: 92.3,
      tempBlksWritten: 45,
    },
    {
      queryid: 'pgq-003',
      fingerprint: 'UPDATE inventory SET stock = stock - $1 WHERE product_id = $2',
      queryText: 'UPDATE inventory SET stock = stock - $1 WHERE product_id = $2',
      calls: 12890,
      totalExecTimeMs: 156789.34,
      meanExecTimeMs: 12.17,
      maxExecTimeMs: 890.23,
      rows: 12890,
      sharedBlksHitPct: 99.1,
      tempBlksWritten: 0,
    },
  ],
  recentAlerts: [
    { id: 'alert-001', instanceId: 'pg-inst-003', instanceName: 'staging-db', severity: 'warning', message: 'Replication lag exceeds 5 seconds', triggeredAt: new Date(now.getTime() - 600_000).toISOString() },
    { id: 'alert-002', instanceId: 'pg-inst-001', instanceName: 'production-primary', severity: 'info', message: 'Connection utilization above 70%', triggeredAt: new Date(now.getTime() - 1800_000).toISOString() },
  ],
};

const mockMetricSeries: MetricTimeSeries[] = [
  { metricName: 'db.postgresql.tps', labels: { instance: 'pg-inst-001' }, datapoints: generateTimeSeries(60, 475, 50) },
  { metricName: 'db.postgresql.connections_active', labels: { instance: 'pg-inst-001' }, datapoints: generateTimeSeries(60, 85, 15) },
  { metricName: 'db.postgresql.connections_idle', labels: { instance: 'pg-inst-001' }, datapoints: generateTimeSeries(60, 42, 8) },
  { metricName: 'db.postgresql.cache_hit_ratio', labels: { instance: 'pg-inst-001' }, datapoints: generateTimeSeries(60, 0.994, 0.003) },
  { metricName: 'db.postgresql.dead_tuples', labels: { instance: 'pg-inst-001' }, datapoints: generateTimeSeries(60, 1250000, 200000) },
  { metricName: 'db.postgresql.block_read_time_ms', labels: { instance: 'pg-inst-001' }, datapoints: generateTimeSeries(60, 12.5, 4) },
  { metricName: 'db.postgresql.replication_lag_bytes', labels: { instance: 'pg-inst-002' }, datapoints: generateTimeSeries(60, 1024, 512) },
  { metricName: 'db.postgresql.wal_rate_bytes', labels: { instance: 'pg-inst-001' }, datapoints: generateTimeSeries(60, 5242880, 1048576) },
];

const mockQueries: QueryPerformance[] = [
  { queryid: 'pgq-001', fingerprint: 'SELECT * FROM orders WHERE user_id = $1 AND status = $2 ORDER BY created_at DESC', queryText: 'SELECT * FROM orders WHERE user_id = 12345 AND status = $2 ORDER BY created_at DESC LIMIT 50', calls: 8423, totalExecTimeMs: 284567.12, meanExecTimeMs: 33.83, maxExecTimeMs: 1250.45, rows: 421150, sharedBlksHitPct: 98.7, tempBlksWritten: 0 },
  { queryid: 'pgq-002', fingerprint: 'SELECT u.*, o.* FROM users u JOIN orders o ON u.id = o.user_id WHERE o.created_at > $1', queryText: 'SELECT u.*, o.* FROM users u JOIN orders o ON u.id = o.user_id WHERE o.created_at > $1', calls: 3215, totalExecTimeMs: 198234.56, meanExecTimeMs: 61.66, maxExecTimeMs: 3420.12, rows: 160750, sharedBlksHitPct: 92.3, tempBlksWritten: 45 },
  { queryid: 'pgq-003', fingerprint: 'UPDATE inventory SET stock = stock - $1 WHERE product_id = $2', queryText: 'UPDATE inventory SET stock = stock - $1 WHERE product_id = $2', calls: 12890, totalExecTimeMs: 156789.34, meanExecTimeMs: 12.17, maxExecTimeMs: 890.23, rows: 12890, sharedBlksHitPct: 99.1, tempBlksWritten: 0 },
  { queryid: 'pgq-004', fingerprint: 'SELECT COUNT(*) FROM sessions WHERE expires_at > NOW()', queryText: 'SELECT COUNT(*) FROM sessions WHERE expires_at > NOW()', calls: 25670, totalExecTimeMs: 123456.78, meanExecTimeMs: 4.81, maxExecTimeMs: 45.23, rows: 25670, sharedBlksHitPct: 99.8, tempBlksWritten: 0 },
  { queryid: 'pgq-005', fingerprint: 'INSERT INTO audit_log (action, user_id, metadata) VALUES ($1, $2, $3)', queryText: 'INSERT INTO audit_log (action, user_id, metadata) VALUES ($1, $2, $3)', calls: 18945, totalExecTimeMs: 94567.12, meanExecTimeMs: 4.99, maxExecTimeMs: 120.56, rows: 18945, sharedBlksHitPct: 99.5, tempBlksWritten: 0 },
  { queryid: 'pgq-006', fingerprint: 'SELECT p.*, c.name AS category FROM products p JOIN categories c ON p.category_id = c.id WHERE p.price > $1', queryText: 'SELECT p.*, c.name AS category FROM products p JOIN categories c ON p.category_id = c.id WHERE p.price > $1', calls: 5621, totalExecTimeMs: 87654.32, meanExecTimeMs: 15.60, maxExecTimeMs: 567.89, rows: 168630, sharedBlksHitPct: 95.2, tempBlksWritten: 12 },
  { queryid: 'pgq-007', fingerprint: 'DELETE FROM notifications WHERE read_at < NOW() - INTERVAL $1', queryText: 'DELETE FROM notifications WHERE read_at < NOW() - INTERVAL $1', calls: 2456, totalExecTimeMs: 76543.21, meanExecTimeMs: 31.17, maxExecTimeMs: 2345.67, rows: 2456, sharedBlksHitPct: 88.9, tempBlksWritten: 0 },
  { queryid: 'pgq-008', fingerprint: 'SELECT SUM(amount) FROM payments WHERE created_at BETWEEN $1 AND $2 AND status = $3', queryText: 'SELECT SUM(amount) FROM payments WHERE created_at BETWEEN $1 AND $2 AND status = $3', calls: 4320, totalExecTimeMs: 65432.10, meanExecTimeMs: 15.15, maxExecTimeMs: 678.90, rows: 4320, sharedBlksHitPct: 97.6, tempBlksWritten: 3 },
  { queryid: 'pgq-009', fingerprint: 'UPDATE users SET last_login = NOW(), login_count = login_count + 1 WHERE id = $1', queryText: 'UPDATE users SET last_login = NOW(), login_count = login_count + 1 WHERE id = $1', calls: 34567, totalExecTimeMs: 54321.09, meanExecTimeMs: 1.57, maxExecTimeMs: 34.56, rows: 34567, sharedBlksHitPct: 99.9, tempBlksWritten: 0 },
  { queryid: 'pgq-010', fingerprint: 'SELECT * FROM events WHERE event_type = $1 AND created_at > $2 ORDER BY created_at DESC LIMIT $3', queryText: 'SELECT * FROM events WHERE event_type = $1 AND created_at > $2 ORDER BY created_at DESC LIMIT $3', calls: 6789, totalExecTimeMs: 43210.98, meanExecTimeMs: 6.36, maxExecTimeMs: 234.56, rows: 339450, sharedBlksHitPct: 96.4, tempBlksWritten: 8 },
];

const mockQueryExplain: QueryExplain = {
  plan: [
    'Limit  (cost=1234.56..5678.90 rows=50 width=245)',
    '  ->  Sort  (cost=1234.56..3456.78 rows=10000 width=245)',
    '        Sort Key: created_at DESC',
    '        ->  Index Scan using idx_orders_user_status on orders  (cost=0.42..2345.67 rows=10000 width=245)',
    '              Index Cond: ((user_id = 12345) AND (status = $2))',
  ],
  formattedPlan: 'Limit -> Sort -> Index Scan using idx_orders_user_status on orders',
  totalCost: 5678.90,
  executionTimeMs: 33.83,
  planningTimeMs: 0.45,
};

const mockTableStats: TableStat[] = [
  { schemaname: 'public', tablename: 'users', liveTup: 1250000, deadTup: 34500, deadTupleRatio: 0.027, seqScan: 15234, idxScan: 456789, tableSize: 524288000, indexSize: 209715200, totalSize: 734003200, lastVacuum: new Date(now.getTime() - 86400_000).toISOString(), lastAutovacuum: new Date(now.getTime() - 3600_000).toISOString(), lastAnalyze: new Date(now.getTime() - 7200_000).toISOString() },
  { schemaname: 'public', tablename: 'orders', liveTup: 8750000, deadTup: 125000, deadTupleRatio: 0.014, seqScan: 3456, idxScan: 2345678, tableSize: 5242880000, indexSize: 1073741824, totalSize: 6316621824, lastVacuum: new Date(now.getTime() - 172800_000).toISOString(), lastAutovacuum: new Date(now.getTime() - 1800_000).toISOString(), lastAnalyze: new Date(now.getTime() - 3600_000).toISOString() },
  { schemaname: 'public', tablename: 'products', liveTup: 456000, deadTup: 8900, deadTupleRatio: 0.019, seqScan: 890, idxScan: 567890, tableSize: 209715200, indexSize: 104857600, totalSize: 314572800, lastVacuum: null, lastAutovacuum: new Date(now.getTime() - 7200_000).toISOString(), lastAnalyze: new Date(now.getTime() - 14400_000).toISOString() },
  { schemaname: 'public', tablename: 'sessions', liveTup: 234000, deadTup: 56700, deadTupleRatio: 0.195, seqScan: 23456, idxScan: 345678, tableSize: 104857600, indexSize: 52428800, totalSize: 157286400, lastVacuum: null, lastAutovacuum: new Date(now.getTime() - 900_000).toISOString(), lastAnalyze: null },
  { schemaname: 'public', tablename: 'payments', liveTup: 3450000, deadTup: 23000, deadTupleRatio: 0.007, seqScan: 567, idxScan: 1234567, tableSize: 2147483648, indexSize: 536870912, totalSize: 2684354560, lastVacuum: new Date(now.getTime() - 259200_000).toISOString(), lastAutovacuum: new Date(now.getTime() - 2400_000).toISOString(), lastAnalyze: new Date(now.getTime() - 4800_000).toISOString() },
  { schemaname: 'public', tablename: 'inventory', liveTup: 890000, deadTup: 12000, deadTupleRatio: 0.013, seqScan: 1234, idxScan: 890123, tableSize: 419430400, indexSize: 167772160, totalSize: 587202560, lastVacuum: null, lastAutovacuum: new Date(now.getTime() - 5400_000).toISOString(), lastAnalyze: new Date(now.getTime() - 10800_000).toISOString() },
  { schemaname: 'public', tablename: 'audit_log', liveTup: 15600000, deadTup: 890000, deadTupleRatio: 0.054, seqScan: 345, idxScan: 23456, tableSize: 8589934592, indexSize: 2147483648, totalSize: 10737418240, lastVacuum: new Date(now.getTime() - 604800_000).toISOString(), lastAutovacuum: new Date(now.getTime() - 1200_000).toISOString(), lastAnalyze: new Date(now.getTime() - 2400_000).toISOString() },
  { schemaname: 'public', tablename: 'notifications', liveTup: 567000, deadTup: 234000, deadTupleRatio: 0.292, seqScan: 45678, idxScan: 123456, tableSize: 314572800, indexSize: 104857600, totalSize: 419430400, lastVacuum: null, lastAutovacuum: new Date(now.getTime() - 3600_000).toISOString(), lastAnalyze: null },
  { schemaname: 'public', tablename: 'events', liveTup: 45600000, deadTup: 567000, deadTupleRatio: 0.012, seqScan: 78901, idxScan: 5678901, tableSize: 21474836480, indexSize: 4294967296, totalSize: 25769803776, lastVacuum: new Date(now.getTime() - 432000_000).toISOString(), lastAutovacuum: new Date(now.getTime() - 600_000).toISOString(), lastAnalyze: new Date(now.getTime() - 1200_000).toISOString() },
  { schemaname: 'public', tablename: 'categories', liveTup: 450, deadTup: 12, deadTupleRatio: 0.026, seqScan: 89012, idxScan: 34567, tableSize: 81920, indexSize: 163840, totalSize: 245760, lastVacuum: null, lastAutovacuum: null, lastAnalyze: new Date(now.getTime() - 86400_000).toISOString() },
  { schemaname: 'public', tablename: 'api_keys', liveTup: 1200, deadTup: 45, deadTupleRatio: 0.036, seqScan: 567, idxScan: 234567, tableSize: 245760, indexSize: 327680, totalSize: 573440, lastVacuum: null, lastAutovacuum: new Date(now.getTime() - 14400_000).toISOString(), lastAnalyze: new Date(now.getTime() - 28800_000).toISOString() },
  { schemaname: 'auth', tablename: 'tokens', liveTup: 89000, deadTup: 34000, deadTupleRatio: 0.276, seqScan: 1234, idxScan: 567890, tableSize: 52428800, indexSize: 31457280, totalSize: 83886080, lastVacuum: null, lastAutovacuum: new Date(now.getTime() - 1800_000).toISOString(), lastAnalyze: null },
  { schemaname: 'analytics', tablename: 'page_views', liveTup: 89000000, deadTup: 1200000, deadTupleRatio: 0.013, seqScan: 456, idxScan: 12345678, tableSize: 32212254720, indexSize: 6442450944, totalSize: 38654705664, lastVacuum: new Date(now.getTime() - 345600_000).toISOString(), lastAutovacuum: new Date(now.getTime() - 4800_000).toISOString(), lastAnalyze: new Date(now.getTime() - 9600_000).toISOString() },
  { schemaname: 'analytics', tablename: 'metrics_agg', liveTup: 12000000, deadTup: 890000, deadTupleRatio: 0.069, seqScan: 234, idxScan: 987654, tableSize: 6442450944, indexSize: 2147483648, totalSize: 8589934592, lastVacuum: null, lastAutovacuum: new Date(now.getTime() - 3600_000).toISOString(), lastAnalyze: new Date(now.getTime() - 7200_000).toISOString() },
  { schemaname: 'analytics', tablename: 'funnel_events', liveTup: 6700000, deadTup: 345000, deadTupleRatio: 0.049, seqScan: 567, idxScan: 4567890, tableSize: 4294967296, indexSize: 1073741824, totalSize: 5368709120, lastVacuum: new Date(now.getTime() - 518400_000).toISOString(), lastAutovacuum: new Date(now.getTime() - 2400_000).toISOString(), lastAnalyze: new Date(now.getTime() - 4800_000).toISOString() },
];

const mockIndexStats: IndexStat[] = [
  { schemaname: 'public', tablename: 'users', indexname: 'idx_users_email', idxScan: 890123, idxTupRead: 890123, idxTupFetch: 890123, idxBlksRead: 1234, idxBlksHit: 567890, indexSize: 67108864, isUnused: false, bloatPct: 2.1 },
  { schemaname: 'public', tablename: 'users', indexname: 'idx_users_created_at', idxScan: 45678, idxTupRead: 123456, idxTupFetch: 123456, idxBlksRead: 567, idxBlksHit: 23456, indexSize: 33554432, isUnused: false, bloatPct: 5.3 },
  { schemaname: 'public', tablename: 'orders', indexname: 'idx_orders_user_status', idxScan: 2345678, idxTupRead: 3456789, idxTupFetch: 3456789, idxBlksRead: 23456, idxBlksHit: 1234567, indexSize: 268435456, isUnused: false, bloatPct: 1.8 },
  { schemaname: 'public', tablename: 'orders', indexname: 'idx_orders_created_at', idxScan: 567890, idxTupRead: 2345678, idxTupFetch: 2345678, idxBlksRead: 8901, idxBlksHit: 456789, indexSize: 134217728, isUnused: false, bloatPct: 3.7 },
  { schemaname: 'public', tablename: 'products', indexname: 'idx_products_category', idxScan: 567890, idxTupRead: 567890, idxTupFetch: 567890, idxBlksRead: 456, idxBlksHit: 123456, indexSize: 33554432, isUnused: false, bloatPct: 1.2 },
  { schemaname: 'public', tablename: 'sessions', indexname: 'idx_sessions_user_id', idxScan: 345678, idxTupRead: 345678, idxTupFetch: 345678, idxBlksRead: 234, idxBlksHit: 56789, indexSize: 16777216, isUnused: false, bloatPct: 8.9 },
  { schemaname: 'public', tablename: 'notifications', indexname: 'idx_notifications_user_read', idxScan: 12, idxTupRead: 45, idxTupFetch: 45, idxBlksRead: 1, idxBlksHit: 12, indexSize: 8388608, isUnused: true, bloatPct: 45.2 },
  { schemaname: 'public', tablename: 'categories', indexname: 'idx_categories_slug', idxScan: 0, idxTupRead: 0, idxTupFetch: 0, idxBlksRead: 0, idxBlksHit: 0, indexSize: 16384, isUnused: true, bloatPct: 12.5 },
];

const mockVacuumStatus: VacuumStatus = {
  workersActive: 2,
  tablesNeedingVacuum: 5,
  xidAgePct: 12.4,
  deadTuplesTotal: 2345678,
  vacuumProgress: [
    { tableName: 'public.notifications', phase: 'scanning heap', progressPct: 34 },
    { tableName: 'analytics.metrics_agg', phase: 'vacuuming indexes', progressPct: 67 },
  ],
};

const mockReplicationStatus: ReplicationStatus = {
  isPrimary: true,
  standbys: [
    {
      applicationName: 'pg-prod-standby-1',
      clientAddr: '10.0.1.52',
      state: 'streaming',
      writeLagSec: 0.012,
      flushLagSec: 0.034,
      replayLagSec: 0.056,
      lagBytes: 16384,
    },
    {
      applicationName: 'pg-prod-standby-2',
      clientAddr: '10.0.1.53',
      state: 'streaming',
      writeLagSec: 0.008,
      flushLagSec: 0.023,
      replayLagSec: 0.045,
      lagBytes: 8192,
    },
  ],
  slots: [
    { slotName: 'standby1_slot', slotType: 'physical', active: true, retainedBytes: 0 },
    { slotName: 'standby2_slot', slotType: 'physical', active: true, retainedBytes: 0 },
    { slotName: 'etl_export_slot', slotType: 'logical', active: true, retainedBytes: 52428800 },
    { slotName: 'inactive_backup_slot', slotType: 'physical', active: false, retainedBytes: 1073741824 },
  ],
};

const mockLockInfo: LockInfo = {
  lockCount: 24,
  blockedCount: 2,
  longestWaitSec: 12.5,
  locksByType: { relation: 8, transactionid: 5, tuple: 4, extend: 3, advisory: 2, object: 2 },
  blockingTree: [
    { pid: 12345, query: 'UPDATE orders SET status = $1 WHERE id = $2', lockType: 'transactionid', waitDuration: 12.5, blockingPid: 12340 },
    { pid: 12350, query: 'SELECT * FROM orders WHERE id = $1 FOR UPDATE', lockType: 'tuple', waitDuration: 8.3, blockingPid: 12345 },
    { pid: 12340, query: 'UPDATE orders SET total = $1 WHERE id = $2', lockType: 'relation', waitDuration: 0, blockingPid: null },
  ],
};

// ---------------------------------------------------------------------------
// API client
// ---------------------------------------------------------------------------

export const dbMonitoringPostgresqlApi = {
  // -- Instances --

  listInstances: async (params?: Record<string, unknown>): Promise<{ instances: DatabaseInstance[]; total: number }> => {
    if (config.useMock) return { instances: mockInstances, total: mockInstances.length };
    const { data } = await iamClient.get<any>(DB_POSTGRESQL_ENDPOINTS.instances, { params });
    return data;
  },

  getInstance: async (id: string): Promise<DatabaseInstance> => {
    if (config.useMock) return mockInstances.find((i) => i.id === id) ?? mockInstances[0];
    const { data } = await iamClient.get<any>(DB_POSTGRESQL_ENDPOINTS.instance(id));
    return data;
  },

  createInstance: async (payload: CreateInstancePayload): Promise<DatabaseInstance> => {
    if (config.useMock) return { ...mockInstances[0], id: `pg-inst-${Date.now()}`, name: payload.name, displayName: payload.displayName ?? payload.name, status: 'unknown', lastSeenAt: '', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() } as DatabaseInstance;
    const { data } = await iamClient.post<any>(DB_POSTGRESQL_ENDPOINTS.instances, payload);
    return data;
  },

  updateInstance: async (id: string, payload: UpdateInstancePayload): Promise<DatabaseInstance> => {
    if (config.useMock) {
      const existing = mockInstances.find((i) => i.id === id) ?? mockInstances[0];
      return { ...existing, ...payload, updatedAt: new Date().toISOString() } as DatabaseInstance;
    }
    const { data } = await iamClient.put<any>(DB_POSTGRESQL_ENDPOINTS.instance(id), payload);
    return data;
  },

  deleteInstance: async (id: string): Promise<void> => {
    if (config.useMock) return;
    await iamClient.delete<any>(DB_POSTGRESQL_ENDPOINTS.instance(id));
  },

  testConnection: async (id: string): Promise<{ success: boolean; latencyMs: number; version: string }> => {
    if (config.useMock) return { success: true, latencyMs: 8, version: '16.2' };
    const { data } = await iamClient.post<any>(DB_POSTGRESQL_ENDPOINTS.testConnection(id));
    return data;
  },

  // -- Metrics --

  getMetrics: async (id: string, params?: MetricsQueryParams): Promise<MetricTimeSeries[]> => {
    if (config.useMock) return mockMetricSeries.map((s) => ({ ...s, labels: { ...s.labels, instance: id } }));
    const { data } = await iamClient.get<any>(DB_POSTGRESQL_ENDPOINTS.metrics(id), { params });
    // Backend returns flat TimeSeriesPoint[]; group into MetricTimeSeries[]
    if (Array.isArray(data)) {
      const grouped = new Map<string, MetricTimeSeries>();
      for (const point of data) {
        const name = point.metricName ?? point.metric_name ?? "";
        if (!grouped.has(name)) {
          grouped.set(name, { metricName: name, labels: point.labels ?? {}, datapoints: [] });
        }
        grouped.get(name)!.datapoints.push({
          timestamp: point.timestamp,
          value: Number(point.value),
        });
      }
      return Array.from(grouped.values());
    }
    return data;
  },

  // -- Queries --

  getQueries: async (id: string, params?: QueriesQueryParams): Promise<{ queries: QueryPerformance[]; total: number }> => {
    if (config.useMock) return { queries: mockQueries, total: mockQueries.length };
    const { data } = await iamClient.get<any>(DB_POSTGRESQL_ENDPOINTS.queries(id), { params });
    return data;
  },

  getQueryDetail: async (id: string, queryid: string): Promise<QueryPerformance> => {
    if (config.useMock) return mockQueries.find((q) => q.queryid === queryid) ?? mockQueries[0];
    const { data } = await iamClient.get<any>(DB_POSTGRESQL_ENDPOINTS.queryDetail(id, queryid));
    return data;
  },

  getQueryExplain: async (id: string, queryid: string): Promise<QueryExplain> => {
    if (config.useMock) return mockQueryExplain;
    const { data } = await iamClient.get<any>(DB_POSTGRESQL_ENDPOINTS.queryExplain(id, queryid));
    return data;
  },

  // -- Tables --

  getTables: async (id: string, params?: TablesQueryParams): Promise<{ tables: TableStat[]; total: number }> => {
    if (config.useMock) {
      let tables = mockTableStats;
      if (params?.schema) tables = tables.filter((t) => t.schemaname === params.schema);
      return { tables, total: tables.length };
    }
    const { data } = await iamClient.get<any>(DB_POSTGRESQL_ENDPOINTS.tables(id), { params });
    return data;
  },

  // -- Indexes --

  getIndexes: async (id: string, params?: IndexesQueryParams): Promise<{ indexes: IndexStat[]; total: number }> => {
    if (config.useMock) {
      let indexes = mockIndexStats;
      if (params?.unusedOnly) indexes = indexes.filter((i) => i.isUnused);
      if (params?.bloatMin !== undefined) indexes = indexes.filter((i) => i.bloatPct >= params.bloatMin!);
      return { indexes, total: indexes.length };
    }
    const { data } = await iamClient.get<any>(DB_POSTGRESQL_ENDPOINTS.indexes(id), { params });
    return data;
  },

  // -- Vacuum --

  getVacuumStatus: async (id: string): Promise<VacuumStatus> => {
    if (config.useMock) return mockVacuumStatus;
    const { data } = await iamClient.get<any>(DB_POSTGRESQL_ENDPOINTS.vacuum(id));
    return data;
  },

  // -- Replication --

  getReplication: async (id: string): Promise<ReplicationStatus> => {
    if (config.useMock) return mockReplicationStatus;
    const { data } = await iamClient.get<any>(DB_POSTGRESQL_ENDPOINTS.replication(id));
    return data;
  },

  // -- Locks --

  getLocks: async (id: string): Promise<LockInfo> => {
    if (config.useMock) return mockLockInfo;
    const { data } = await iamClient.get<any>(DB_POSTGRESQL_ENDPOINTS.locks(id));
    return data;
  },

  // -- Overview --

  getOverview: async (): Promise<PostgreSQLOverview> => {
    if (config.useMock) return mockOverview;
    const { data } = await iamClient.get<any>(DB_POSTGRESQL_ENDPOINTS.overview);
    return data;
  },
};

export { DB_POSTGRESQL_ENDPOINTS };
