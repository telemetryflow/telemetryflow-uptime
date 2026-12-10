import { iamClient } from './iam';
import { config } from '@/config';
import type {
  DatabaseInstance,
  DatabaseInstanceDetail,
  InstanceTag,
  MonitoringRule,
  FleetStats,
  FleetStatsByType,
  FleetStatsByProvider,
  FleetStatsByStatus,
  TestConnectionResult,
  BulkOperationResult,
  DatabaseTypeMetadata,
  RegisterInstancePayload,
  UpdateInstancePayload,
  ListInstancesQuery,
  BulkOperationPayload,
  InstanceListResult,
  QanStatusResult,
  QanSetupResult,
} from '@/types/db-monitoring-inventory';

const BASE = '/db-monitoring/inventory';

// ---------------------------------------------------------------------------
// Built-in type registry — always available regardless of backend availability.
// Mirrors backend TypeMetadataRegistry so the Add Datasource wizard works
// even when the /types endpoint is unreachable or returns an empty array.
// ---------------------------------------------------------------------------
export const BUILTIN_DB_TYPES: DatabaseTypeMetadata[] = [
  // ── Relational ────────────────────────────────────────────────────────────
  { type: 'mysql',             label: 'MySQL',                  category: 'relational',  providers: ['self-hosted','docker','kubernetes'], defaultPort: 3306,  agentRequired: true,  metricPrefix: 'db.mysql',       connectionSchema: {}, collectionSchema: {} },
  { type: 'mariadb',           label: 'MariaDB',                category: 'relational',  providers: ['self-hosted','docker','kubernetes'], defaultPort: 3306,  agentRequired: true,  metricPrefix: 'db.mysql',       connectionSchema: {}, collectionSchema: {} },
  { type: 'percona',           label: 'Percona Server',         category: 'relational',  providers: ['self-hosted','docker'],             defaultPort: 3306,  agentRequired: true,  metricPrefix: 'db.mysql',       connectionSchema: {}, collectionSchema: {} },
  { type: 'postgresql',        label: 'PostgreSQL',             category: 'relational',  providers: ['self-hosted','docker','kubernetes'], defaultPort: 5432,  agentRequired: true,  metricPrefix: 'db.postgresql',  connectionSchema: {}, collectionSchema: {} },
  { type: 'mssql',             label: 'SQL Server',             category: 'relational',  providers: ['self-hosted','docker'],             defaultPort: 1433,  agentRequired: true,  metricPrefix: 'db.mssql',       connectionSchema: {}, collectionSchema: {} },
  { type: 'cockroachdb',       label: 'CockroachDB',            category: 'relational',  providers: ['self-hosted','docker'],             defaultPort: 26257, agentRequired: true,  metricPrefix: 'db.cockroachdb', connectionSchema: {}, collectionSchema: {} },
  { type: 'timescaledb',       label: 'TimescaleDB',            category: 'time-series', providers: ['self-hosted','docker'],             defaultPort: 5432,  agentRequired: true,  metricPrefix: 'db.postgresql',  connectionSchema: {}, collectionSchema: {} },
  { type: 'sqlite3',           label: 'SQLite3',                category: 'relational',  providers: ['self-hosted'],                     defaultPort: 0,     agentRequired: true,  metricPrefix: 'db.sqlite3',     connectionSchema: {}, collectionSchema: {} },
  // ── Document ──────────────────────────────────────────────────────────────
  { type: 'mongodb',           label: 'MongoDB',                category: 'document',    providers: ['self-hosted','docker','kubernetes'], defaultPort: 27017, agentRequired: true,  metricPrefix: 'db.mongodb',     connectionSchema: {}, collectionSchema: {} },
  { type: 'mongodb-atlas',     label: 'MongoDB Atlas',          category: 'document',    providers: ['mongodb-atlas'],                   defaultPort: 27017, agentRequired: false, metricPrefix: 'db.mongodb',     connectionSchema: {}, collectionSchema: {} },
  // ── Columnar ──────────────────────────────────────────────────────────────
  { type: 'clickhouse',        label: 'ClickHouse',             category: 'columnar',    providers: ['self-hosted','docker','kubernetes'], defaultPort: 8123,  agentRequired: true,  metricPrefix: 'db.clickhouse',  connectionSchema: {}, collectionSchema: {} },
  // ── Key-Value ─────────────────────────────────────────────────────────────
  { type: 'dynamodb',          label: 'Amazon DynamoDB',        category: 'key-value',   providers: ['aws-dynamodb'],                    defaultPort: 443,   agentRequired: false, metricPrefix: 'db.dynamodb',    connectionSchema: {}, collectionSchema: {} },
  // ── AWS RDS / Aurora ──────────────────────────────────────────────────────
  { type: 'rds-mysql',         label: 'Amazon RDS MySQL',       category: 'relational',  providers: ['aws-rds'],                         defaultPort: 3306,  agentRequired: true,  metricPrefix: 'db.mysql',       connectionSchema: {}, collectionSchema: {} },
  { type: 'rds-mariadb',       label: 'Amazon RDS MariaDB',     category: 'relational',  providers: ['aws-rds'],                         defaultPort: 3306,  agentRequired: true,  metricPrefix: 'db.mysql',       connectionSchema: {}, collectionSchema: {} },
  { type: 'aurora-mysql',      label: 'Aurora MySQL',           category: 'relational',  providers: ['aws-aurora'],                      defaultPort: 3306,  agentRequired: true,  metricPrefix: 'db.mysql',       connectionSchema: {}, collectionSchema: {} },
  { type: 'aurora-postgresql', label: 'Aurora PostgreSQL',      category: 'relational',  providers: ['aws-aurora'],                      defaultPort: 5432,  agentRequired: true,  metricPrefix: 'db.postgresql',  connectionSchema: {}, collectionSchema: {} },
];

// ---- Mock data ----
const mockInstances: DatabaseInstance[] = [
  {
    id: 'inst-001', name: 'mysql-production', displayName: 'MySQL Production', type: 'mysql',
    host: 'mysql-prod.internal', port: 3306, databaseName: 'app_production', version: '8.0.35',
    provider: 'self-hosted', environment: 'production', status: 'online',
    lastSeenAt: new Date().toISOString(), errorCount: 0, agentId: 'agent-001',
    tags: [{ key: 'environment', value: 'production' }, { key: 'team', value: 'backend' }],
    organizationId: 'org-001', createdAt: '2024-01-01T00:00:00Z', updatedAt: new Date().toISOString(),
  },
  {
    id: 'inst-002', name: 'postgresql-production', displayName: 'PostgreSQL Production', type: 'postgresql',
    host: 'pg-prod.internal', port: 5432, databaseName: 'platform', version: '16.1',
    provider: 'self-hosted', environment: 'production', status: 'online',
    lastSeenAt: new Date().toISOString(), errorCount: 0,
    tags: [{ key: 'environment', value: 'production' }, { key: 'team', value: 'platform' }],
    organizationId: 'org-001', createdAt: '2024-01-01T00:00:00Z', updatedAt: new Date().toISOString(),
  },
  {
    id: 'inst-003', name: 'clickhouse-analytics', displayName: 'ClickHouse Analytics', type: 'clickhouse',
    host: 'clickhouse.monitoring.svc.cluster.local', port: 8123, databaseName: import.meta.env.VITE_CLICKHOUSE_DB || 'telemetryflow_db', version: '23.10.1',
    provider: 'kubernetes', environment: 'production', status: 'degraded',
    lastSeenAt: new Date(Date.now() - 5 * 60000).toISOString(), errorCount: 3,
    tags: [{ key: 'tier', value: 'analytics' }],
    organizationId: 'org-001', createdAt: '2024-01-01T00:00:00Z', updatedAt: new Date().toISOString(),
  },
  {
    id: 'inst-004', name: 'mongodb-replicaset', type: 'mongodb',
    host: 'mongo-rs.internal', port: 27017, databaseName: 'events', version: '7.0.4',
    provider: 'self-hosted', environment: 'production', status: 'online',
    lastSeenAt: new Date().toISOString(), errorCount: 0,
    tags: [{ key: 'environment', value: 'production' }],
    organizationId: 'org-001', createdAt: '2024-01-01T00:00:00Z', updatedAt: new Date().toISOString(),
  },
  {
    id: 'inst-005', name: 'rds-mysql-production', displayName: 'AWS RDS MySQL', type: 'rds-mysql',
    host: 'prod-db.cluster-abc123.us-east-1.rds.amazonaws.com', port: 3306, databaseName: 'ecommerce', version: '8.0.35',
    provider: 'aws-rds', region: 'us-east-1', environment: 'production', status: 'online',
    lastSeenAt: new Date().toISOString(), errorCount: 0,
    tags: [{ key: 'cost_center', value: 'engineering' }],
    organizationId: 'org-001', createdAt: '2024-01-01T00:00:00Z', updatedAt: new Date().toISOString(),
  },
  {
    id: 'inst-006', name: 'mssql-production', displayName: 'SQL Server Production', type: 'mssql',
    host: 'sqlserver.internal', port: 1433, databaseName: 'LegacyERP', version: '2019',
    provider: 'self-hosted', environment: 'production', status: 'online',
    lastSeenAt: new Date().toISOString(), errorCount: 0,
    tags: [{ key: 'environment', value: 'production' }],
    organizationId: 'org-001', createdAt: '2024-01-01T00:00:00Z', updatedAt: new Date().toISOString(),
  },
  {
    id: 'inst-007', name: 'mysql-staging', displayName: 'MySQL Staging', type: 'mysql',
    host: 'mysql-staging.internal', port: 3306, databaseName: 'app_staging', version: '8.0.35',
    provider: 'docker', environment: 'staging', status: 'online',
    lastSeenAt: new Date().toISOString(), errorCount: 0,
    tags: [{ key: 'environment', value: 'staging' }],
    organizationId: 'org-001', createdAt: '2024-01-01T00:00:00Z', updatedAt: new Date().toISOString(),
  },
  {
    id: 'inst-008', name: 'sqlite3-appdb', displayName: 'SQLite3 App DB', type: 'sqlite3',
    host: 'localhost', port: 0, version: '3.44.0',
    provider: 'self-hosted', environment: 'development', status: 'online',
    lastSeenAt: new Date().toISOString(), errorCount: 0,
    tags: [{ key: 'environment', value: 'development' }],
    organizationId: 'org-001', createdAt: '2024-01-01T00:00:00Z', updatedAt: new Date().toISOString(),
  },
  {
    id: 'inst-009', name: 'cockroachdb-production', displayName: 'CockroachDB Production', type: 'cockroachdb',
    host: 'cockroachdb-prod.internal', port: 26257, databaseName: 'defaultdb', version: '24.1.1',
    provider: 'self-hosted', environment: 'production', status: 'online',
    lastSeenAt: new Date().toISOString(), errorCount: 0, agentId: 'agent-009',
    tags: [{ key: 'environment', value: 'production' }, { key: 'team', value: 'platform' }],
    organizationId: 'org-001', createdAt: '2024-02-01T00:00:00Z', updatedAt: new Date().toISOString(),
  },
  {
    id: 'inst-010', name: 'timescaledb-metrics', displayName: 'TimescaleDB Metrics', type: 'timescaledb',
    host: 'timescaledb-prod.internal', port: 5432, databaseName: 'metrics', version: '2.14.2',
    provider: 'self-hosted', environment: 'production', status: 'online',
    lastSeenAt: new Date().toISOString(), errorCount: 0, agentId: 'agent-010',
    tags: [{ key: 'environment', value: 'production' }, { key: 'team', value: 'observability' }],
    organizationId: 'org-001', createdAt: '2024-02-05T00:00:00Z', updatedAt: new Date().toISOString(),
  },
  {
    id: 'inst-011', name: 'mariadb-production', displayName: 'MariaDB Production', type: 'mariadb',
    host: 'mariadb-prod.internal', port: 3306, databaseName: 'app_production', version: '11.2.3',
    provider: 'self-hosted', environment: 'production', status: 'online',
    lastSeenAt: new Date().toISOString(), errorCount: 0, agentId: 'agent-011',
    tags: [{ key: 'environment', value: 'production' }, { key: 'team', value: 'backend' }],
    organizationId: 'org-001', createdAt: '2024-02-10T00:00:00Z', updatedAt: new Date().toISOString(),
  },
  {
    id: 'inst-012', name: 'percona-cluster', displayName: 'Percona XtraDB Cluster', type: 'percona',
    host: 'percona-prod.internal', port: 3306, databaseName: 'app_production', version: '8.0.35-27',
    provider: 'self-hosted', environment: 'production', status: 'degraded',
    lastSeenAt: new Date().toISOString(), errorCount: 2, agentId: 'agent-012',
    tags: [{ key: 'environment', value: 'production' }, { key: 'team', value: 'backend' }],
    organizationId: 'org-001', createdAt: '2024-02-12T00:00:00Z', updatedAt: new Date().toISOString(),
  },
  // ── AWS Aurora / RDS-PostgreSQL / DynamoDB / MongoDB Atlas (registered so the
  //    per-engine overview pages render data instead of the empty state) ───────
  {
    id: 'inst-013', name: 'tdid-aurora-payments', displayName: 'Aurora Payments (Prod)', type: 'aurora-mysql',
    host: 'tdid-aurora-payments.cluster-abc123.ap-southeast-3.rds.amazonaws.com', port: 3306, databaseName: 'payments', version: '3.07.1',
    provider: 'aws-aurora', region: 'ap-southeast-3', environment: 'production', status: 'online',
    lastSeenAt: '2026-11-27T00:55:00Z', errorCount: 0, agentId: 'agent-013',
    tags: [{ key: 'environment', value: 'production' }, { key: 'team', value: 'payments' }],
    organizationId: 'org-001', createdAt: '2024-03-01T00:00:00Z', updatedAt: '2026-11-27T00:55:00Z',
  },
  {
    id: 'inst-014', name: 'tdid-aurora-analytics', displayName: 'Aurora Analytics (Prod)', type: 'aurora-postgresql',
    host: 'tdid-aurora-analytics.cluster-def456.ap-southeast-3.rds.amazonaws.com', port: 5432, databaseName: 'analytics', version: '15.4',
    provider: 'aws-aurora', region: 'ap-southeast-3', environment: 'production', status: 'online',
    lastSeenAt: '2026-11-27T00:55:00Z', errorCount: 0, agentId: 'agent-014',
    tags: [{ key: 'environment', value: 'production' }, { key: 'team', value: 'data' }],
    organizationId: 'org-001', createdAt: '2024-03-04T00:00:00Z', updatedAt: '2026-11-27T00:55:00Z',
  },
  {
    id: 'inst-015', name: 'tdid-rds-pg-orders', displayName: 'RDS PostgreSQL Orders', type: 'rds-postgresql',
    host: 'tdid-rds-pg-orders.abc123.ap-southeast-3.rds.amazonaws.com', port: 5432, databaseName: 'orders', version: '16.3',
    provider: 'aws-rds', region: 'ap-southeast-3', environment: 'production', status: 'online',
    lastSeenAt: '2026-11-27T00:55:00Z', errorCount: 0, agentId: 'agent-015',
    tags: [{ key: 'environment', value: 'production' }, { key: 'team', value: 'orders' }],
    organizationId: 'org-001', createdAt: '2024-03-06T00:00:00Z', updatedAt: '2026-11-27T00:55:00Z',
  },
  {
    id: 'inst-016', name: 'tdid-rds-pg-checkout', displayName: 'RDS PostgreSQL Checkout', type: 'rds-postgresql',
    host: 'tdid-rds-pg-checkout.abc123.ap-southeast-3.rds.amazonaws.com', port: 5432, databaseName: 'checkout', version: '16.3',
    provider: 'aws-rds', region: 'ap-southeast-3', environment: 'staging', status: 'degraded',
    lastSeenAt: '2026-11-27T00:55:00Z', errorCount: 3, agentId: 'agent-016',
    tags: [{ key: 'environment', value: 'staging' }, { key: 'team', value: 'checkout' }],
    organizationId: 'org-001', createdAt: '2024-03-08T00:00:00Z', updatedAt: '2026-11-27T00:55:00Z',
  },
  {
    id: 'inst-017', name: 'tdid-ddb-sessions', displayName: 'DynamoDB Sessions', type: 'dynamodb',
    host: 'dynamodb.ap-southeast-3.amazonaws.com', port: 443, databaseName: 'tdid-sessions', version: '2019.11.21',
    provider: 'aws-dynamodb', region: 'ap-southeast-3', environment: 'production', status: 'online',
    lastSeenAt: '2026-11-27T00:55:00Z', errorCount: 0,
    tags: [{ key: 'environment', value: 'production' }, { key: 'team', value: 'platform' }],
    organizationId: 'org-001', createdAt: '2024-03-10T00:00:00Z', updatedAt: '2026-11-27T00:55:00Z',
  },
  {
    id: 'inst-018', name: 'tdid-ddb-events', displayName: 'DynamoDB Events', type: 'dynamodb',
    host: 'dynamodb.ap-southeast-3.amazonaws.com', port: 443, databaseName: 'tdid-events', version: '2019.11.21',
    provider: 'aws-dynamodb', region: 'ap-southeast-3', environment: 'production', status: 'online',
    lastSeenAt: '2026-11-27T00:55:00Z', errorCount: 0,
    tags: [{ key: 'environment', value: 'production' }, { key: 'team', value: 'telemetry' }],
    organizationId: 'org-001', createdAt: '2024-03-12T00:00:00Z', updatedAt: '2026-11-27T00:55:00Z',
  },
  {
    id: 'inst-019', name: 'tdid-atlas-catalog', displayName: 'Atlas Catalog (M40)', type: 'mongodb-atlas',
    host: 'tdid-atlas-catalog.abc12.mongodb.net', port: 27017, databaseName: 'catalog', version: '7.0.9',
    provider: 'mongodb-atlas', region: 'ap-southeast-3', environment: 'production', status: 'online',
    lastSeenAt: '2026-11-27T00:55:00Z', errorCount: 0,
    tags: [{ key: 'environment', value: 'production' }, { key: 'team', value: 'catalog' }],
    organizationId: 'org-001', createdAt: '2024-03-14T00:00:00Z', updatedAt: '2026-11-27T00:55:00Z',
  },
  {
    id: 'inst-020', name: 'tdid-atlas-profiles', displayName: 'Atlas Profiles (M30)', type: 'mongodb-atlas',
    host: 'tdid-atlas-profiles.abc12.mongodb.net', port: 27017, databaseName: 'profiles', version: '7.0.9',
    provider: 'mongodb-atlas', region: 'ap-southeast-3', environment: 'production', status: 'online',
    lastSeenAt: '2026-11-27T00:55:00Z', errorCount: 0,
    tags: [{ key: 'environment', value: 'production' }, { key: 'team', value: 'identity' }],
    organizationId: 'org-001', createdAt: '2024-03-16T00:00:00Z', updatedAt: '2026-11-27T00:55:00Z',
  },
];

const mockFleetStats: FleetStats = {
  total: 8, online: 7, offline: 0, degraded: 1, maintenance: 0, unknown: 0,
  typeCount: 6, providerCount: 4, activeRules: 3,
};

const DB_INVENTORY_ENDPOINTS = {
  instances: `${BASE}/instances`,
  instance: (id: string) => `${BASE}/instances/${id}`,
  testAdHoc: `${BASE}/instances/test-connection`,
  agentRegister: `${BASE}/instances/agent-register`,
  bulk: `${BASE}/instances/bulk`,
  instanceTest: (id: string) => `${BASE}/instances/${id}/test`,
  instanceSync: (id: string) => `${BASE}/instances/${id}/sync`,
  instanceStatus: (id: string) => `${BASE}/instances/${id}/status`,
  instanceTags: (id: string) => `${BASE}/instances/${id}/tags`,
  instanceTag: (id: string, key: string) => `${BASE}/instances/${id}/tags/${key}`,
  instanceRules: (id: string) => `${BASE}/instances/${id}/rules`,
  types: `${BASE}/types`,
  providers: `${BASE}/providers`,
  stats: `${BASE}/stats`,
  statsByType: `${BASE}/stats/by-type`,
  statsByProvider: `${BASE}/stats/by-provider`,
  statsByStatus: `${BASE}/stats/by-status`,
  rules: `${BASE}/rules`,
  rule: (id: string) => `${BASE}/rules/${id}`,
  qanStatus: (id: string) => `${BASE}/instances/${id}/qan-status`,
  qanSetup: (id: string) => `${BASE}/instances/${id}/qan-setup`,
};

export const dbMonitoringInventoryApi = {
  listInstances: async (params?: ListInstancesQuery): Promise<InstanceListResult> => {
    if (config.useMock) {
      return {
        instances: mockInstances,
        total: mockInstances.length,
        page: 1,
        limit: 20,
        totalPages: 1,
      };
    }
    return iamClient.get<any>(DB_INVENTORY_ENDPOINTS.instances, { params });
  },

  getInstance: async (id: string): Promise<DatabaseInstanceDetail> => {
    if (config.useMock) {
      const found = mockInstances.find((i) => i.id === id);
      return { ...found!, connectionConfig: { username: 'admin', password: '***' }, collectionConfig: { collectionIntervalSeconds: 30, queryAnalyticsEnabled: false, schemaMonitoringEnabled: false, includeDatabases: [], excludeDatabases: [], typeSpecificToggles: {} }, metadata: {}, rules: [] };
    }
    return iamClient.get<any>(DB_INVENTORY_ENDPOINTS.instance(id));
  },

  registerInstance: async (payload: RegisterInstancePayload): Promise<{ id: string }> => {
    if (config.useMock) return { id: 'new-' + Date.now() };
    return iamClient.post<any>(DB_INVENTORY_ENDPOINTS.instances, payload);
  },

  updateInstance: async (id: string, payload: UpdateInstancePayload): Promise<{ id: string }> => {
    if (config.useMock) return { id };
    return iamClient.patch<any>(DB_INVENTORY_ENDPOINTS.instance(id), payload);
  },

  deleteInstance: async (id: string): Promise<void> => {
    if (config.useMock) return;
    await iamClient.delete<any>(DB_INVENTORY_ENDPOINTS.instance(id));
  },

  testConnection: async (id: string): Promise<TestConnectionResult> => {
    if (config.useMock) return { success: true, latencyMs: 12, version: '8.0.35' };
    return iamClient.post<any>(DB_INVENTORY_ENDPOINTS.instanceTest(id));
  },

  testConnectionAdHoc: async (type: string, connectionConfig: Record<string, unknown>): Promise<TestConnectionResult> => {
    if (config.useMock) return { success: true, latencyMs: 8, version: '8.0.35' };
    return iamClient.post<any>(DB_INVENTORY_ENDPOINTS.testAdHoc, { type, connection_config: connectionConfig });
  },

  updateStatus: async (id: string, status: string, maintenanceUntil?: string): Promise<void> => {
    if (config.useMock) return;
    await iamClient.put<any>(DB_INVENTORY_ENDPOINTS.instanceStatus(id), { status, maintenance_until: maintenanceUntil });
  },

  getTags: async (id: string): Promise<InstanceTag[]> => {
    if (config.useMock) return mockInstances.find((i) => i.id === id)?.tags ?? [];
    return iamClient.get<any>(DB_INVENTORY_ENDPOINTS.instanceTags(id));
  },

  replaceTags: async (id: string, tags: InstanceTag[]): Promise<void> => {
    if (config.useMock) return;
    await iamClient.put<any>(DB_INVENTORY_ENDPOINTS.instanceTags(id), { tags });
  },

  mergeTags: async (id: string, tags: InstanceTag[]): Promise<void> => {
    if (config.useMock) return;
    await iamClient.patch<any>(DB_INVENTORY_ENDPOINTS.instanceTags(id), { tags });
  },

  deleteTag: async (id: string, key: string): Promise<void> => {
    if (config.useMock) return;
    await iamClient.delete<any>(DB_INVENTORY_ENDPOINTS.instanceTag(id, key));
  },

  getInstanceRules: async (id: string): Promise<MonitoringRule[]> => {
    if (config.useMock) return [];
    return iamClient.get<any>(DB_INVENTORY_ENDPOINTS.instanceRules(id));
  },

  createRule: async (instanceId: string, payload: Partial<MonitoringRule>): Promise<{ id: string }> => {
    if (config.useMock) return { id: 'rule-' + Date.now() };
    return iamClient.post<any>(DB_INVENTORY_ENDPOINTS.instanceRules(instanceId), {
      metric_name: payload.metricName,
      operator: payload.operator,
      threshold: payload.threshold,
      duration_seconds: payload.durationSeconds,
      severity: payload.severity,
      notification_channel_ids: payload.notificationChannelIds,
      cooldown_seconds: payload.cooldownSeconds,
      description: payload.description,
    });
  },

  bulkOperate: async (payload: BulkOperationPayload): Promise<BulkOperationResult> => {
    if (config.useMock) return { results: payload.instance_ids.map((id) => ({ id, success: true })), total: payload.instance_ids.length, succeeded: payload.instance_ids.length };
    return iamClient.post<any>(DB_INVENTORY_ENDPOINTS.bulk, payload);
  },

  getTypes: async (): Promise<DatabaseTypeMetadata[]> => {
    if (config.useMock) return BUILTIN_DB_TYPES;
    const res = await iamClient.get<any>(DB_INVENTORY_ENDPOINTS.types);
    // iamClient already unwraps response.data, so res IS the array
    return Array.isArray(res) ? res : [];
  },

  getProviders: async (): Promise<string[]> => {
    if (config.useMock) return ['self-hosted', 'aws-rds', 'aws-aurora', 'docker', 'kubernetes'];
    return iamClient.get<any>(DB_INVENTORY_ENDPOINTS.providers);
  },

  getStats: async (): Promise<FleetStats> => {
    if (config.useMock) return mockFleetStats;
    return iamClient.get<any>(DB_INVENTORY_ENDPOINTS.stats);
  },

  getStatsByType: async (): Promise<FleetStatsByType> => {
    if (config.useMock) return { mysql: 2, postgresql: 1, clickhouse: 1, mongodb: 1, 'rds-mysql': 1, mssql: 1, sqlite3: 1, mariadb: 1, percona: 1, cockroachdb: 1, timescaledb: 1, 'aurora-mysql': 1, 'aurora-postgresql': 1, 'rds-postgresql': 2, dynamodb: 2, 'mongodb-atlas': 2 };
    return iamClient.get<any>(DB_INVENTORY_ENDPOINTS.statsByType);
  },

  getStatsByProvider: async (): Promise<FleetStatsByProvider> => {
    if (config.useMock) return { 'self-hosted': 5, 'aws-rds': 1, docker: 1, kubernetes: 1 };
    return iamClient.get<any>(DB_INVENTORY_ENDPOINTS.statsByProvider);
  },

  getStatsByStatus: async (): Promise<FleetStatsByStatus> => {
    if (config.useMock) return { online: 7, degraded: 1 };
    return iamClient.get<any>(DB_INVENTORY_ENDPOINTS.statsByStatus);
  },

  listRules: async (params?: { page?: number; page_size?: number; instance_id?: string }): Promise<{ rules: MonitoringRule[]; total: number }> => {
    if (config.useMock) return { rules: [], total: 0 };
    return iamClient.get<any>(DB_INVENTORY_ENDPOINTS.rules, { params });
  },

  getRule: async (id: string): Promise<MonitoringRule> => {
    if (config.useMock) throw new Error('Not found');
    return iamClient.get<any>(DB_INVENTORY_ENDPOINTS.rule(id));
  },

  updateRule: async (id: string, payload: Partial<MonitoringRule>): Promise<void> => {
    if (config.useMock) return;
    await iamClient.patch<any>(DB_INVENTORY_ENDPOINTS.rule(id), {
      metric_name: payload.metricName,
      operator: payload.operator,
      threshold: payload.threshold,
      enabled: payload.enabled,
    });
  },

  deleteRule: async (id: string): Promise<void> => {
    if (config.useMock) return;
    await iamClient.delete<any>(DB_INVENTORY_ENDPOINTS.rule(id));
  },

  checkQanStatus: async (id: string): Promise<QanStatusResult> => {
    if (config.useMock) {
      return {
        instanceId: id,
        instanceName: 'Mock Instance',
        type: 'mysql',
        qanEnabled: false,
        collectionIntervalSeconds: 30,
        schemaMonitoringEnabled: false,
        includeDatabases: [],
        excludeDatabases: [],
        typeSpecificToggles: {},
        status: 'online',
        version: '8.0.35',
      };
    }
    return iamClient.get<any>(DB_INVENTORY_ENDPOINTS.qanStatus(id));
  },

  setupQan: async (id: string, force?: boolean): Promise<QanSetupResult> => {
    if (config.useMock) return { instanceId: id, qanEnabled: true, message: 'QAN enabled (mock).' };
    return iamClient.post<any>(DB_INVENTORY_ENDPOINTS.qanSetup(id), { force });
  },
};

export { DB_INVENTORY_ENDPOINTS };
