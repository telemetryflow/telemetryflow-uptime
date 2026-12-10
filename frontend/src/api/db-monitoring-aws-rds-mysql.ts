import config from '@/config';
import { iamClient } from './iam';
import type {
  AwsCredential, AwsCredentialListResult,
  AwsRdsMysqlInstance, AwsRdsMysqlInstanceListResult,
  DiscoverInstancesResult, DiscoveredInstance,
  RdsMysqlMetricPoint, RdsMysqlQueryEntry, RdsMysqlQueryListResult,
  RdsMysqlEvent, RdsMysqlEventListResult, RdsMysqlPiMetric,
  AwsRdsMysqlOverviewStats,
} from '@/types/db-monitoring-aws-rds-mysql';

const BASE = '/db-monitoring/aws-rds-mysql';

const now = new Date();
const dayAgo = new Date(now.getTime() - 86400_000);
const hourAgo = new Date(now.getTime() - 3600_000);

// ── Mock Data ────────────────────────────────────────────────────────────

const mockCredential: AwsCredential = {
  id: 'cred-001',
  organizationId: 'a0000000-0000-0000-0000-000000000001',
  name: 'Production AWS',
  credentialType: 'access_key',
  accessKeyId: 'AKIA***********',
  region: 'us-east-1',
  isValid: true,
  lastValidatedAt: now.toISOString(),
  createdAt: '2024-01-15T10:00:00Z',
  updatedAt: now.toISOString(),
};

const mockPrimary: AwsRdsMysqlInstance = {
  id: 'inst-001',
  organizationId: 'a0000000-0000-0000-0000-000000000001',
  credentialId: 'cred-001',
  dbInstanceIdentifier: 'tf-prod-mysql-primary',
  displayName: 'Production MySQL Primary',
  engine: 'mysql',
  engineVersion: '8.0.35',
  dbInstanceClass: 'db.r6g.xlarge',
  storageType: 'gp3',
  allocatedStorage: 500,
  maxAllocatedStorage: 1000,
  storageEncrypted: true,
  multiAz: true,
  availabilityZone: 'us-east-1a',
  endpointAddress: 'tf-prod-mysql-primary.abcdefghijkl.us-east-1.rds.amazonaws.com',
  endpointPort: 3306,
  vpcId: 'vpc-0abcdef',
  subnetGroup: 'tf-prod-db-subnet',
  parameterGroup: 'tf-prod-mysql-params',
  dbStatus: 'available',
  performanceInsightsEnabled: true,
  enhancedMonitoringEnabled: true,
  enhancedMonitoringInterval: 60,
  isReadReplica: false,
  readReplicaIdentifiers: ['tf-prod-mysql-replica-1'],
  backupRetentionPeriod: 7,
  preferredBackupWindow: '03:00-04:00',
  preferredMaintenanceWindow: 'sun:04:00-sun:05:00',
  collectionEnabled: true,
  lastMetadataRefreshAt: now.toISOString(),
  createdAt: '2024-02-10T08:00:00Z',
  updatedAt: now.toISOString(),
};

const mockReplica: AwsRdsMysqlInstance = {
  id: 'inst-002',
  organizationId: 'a0000000-0000-0000-0000-000000000001',
  credentialId: 'cred-001',
  dbInstanceIdentifier: 'tf-prod-mysql-replica-1',
  displayName: 'Production MySQL Replica',
  engine: 'mysql',
  engineVersion: '8.0.35',
  dbInstanceClass: 'db.r6g.large',
  storageType: 'gp3',
  allocatedStorage: 500,
  storageEncrypted: true,
  multiAz: false,
  availabilityZone: 'us-east-1b',
  endpointAddress: 'tf-prod-mysql-replica-1.abcdefghijkl.us-east-1.rds.amazonaws.com',
  endpointPort: 3306,
  dbStatus: 'available',
  performanceInsightsEnabled: false,
  enhancedMonitoringEnabled: false,
  isReadReplica: true,
  sourceDbIdentifier: 'tf-prod-mysql-primary',
  readReplicaIdentifiers: [],
  collectionEnabled: true,
  createdAt: '2024-02-10T08:30:00Z',
  updatedAt: now.toISOString(),
};

const mockMariaDB: AwsRdsMysqlInstance = {
  id: 'inst-003',
  organizationId: 'a0000000-0000-0000-0000-000000000001',
  credentialId: 'cred-001',
  dbInstanceIdentifier: 'tf-staging-mariadb',
  displayName: 'Staging MariaDB',
  engine: 'mariadb',
  engineVersion: '10.6.12',
  dbInstanceClass: 'db.t3.medium',
  storageType: 'gp2',
  allocatedStorage: 100,
  storageEncrypted: false,
  multiAz: false,
  availabilityZone: 'us-east-1c',
  endpointAddress: 'tf-staging-mariadb.abcdefghijkl.us-east-1.rds.amazonaws.com',
  endpointPort: 3306,
  dbStatus: 'available',
  performanceInsightsEnabled: false,
  enhancedMonitoringEnabled: false,
  isReadReplica: false,
  readReplicaIdentifiers: [],
  collectionEnabled: true,
  createdAt: '2024-06-01T12:00:00Z',
  updatedAt: now.toISOString(),
};

const mockInstances: AwsRdsMysqlInstance[] = [mockPrimary, mockReplica, mockMariaDB];

function generateMetricSeries(metricName: string, points: number, baseValue: number, variance: number): RdsMysqlMetricPoint[] {
  const result: RdsMysqlMetricPoint[] = [];
  for (let i = 0; i < points; i++) {
    result.push({
      timestamp: new Date(hourAgo.getTime() + i * (3600_000 / points)).toISOString(),
      metric_name: metricName,
      value: baseValue + (Math.random() - 0.5) * variance,
    });
  }
  return result;
}

const mockMetrics: Record<string, RdsMysqlMetricPoint[]> = {
  CPUUtilization: generateMetricSeries('CPUUtilization', 60, 35, 30),
  DatabaseConnections: generateMetricSeries('DatabaseConnections', 60, 120, 50),
  FreeableMemory: generateMetricSeries('FreeableMemory', 60, 4_294_967_296, 1_000_000),
  FreeStorageSpace: generateMetricSeries('FreeStorageSpace', 60, 400_000_000_000, 1_000_000),
  ReadIOPS: generateMetricSeries('ReadIOPS', 60, 500, 200),
  WriteIOPS: generateMetricSeries('WriteIOPS', 60, 300, 100),
  ReadLatency: generateMetricSeries('ReadLatency', 60, 2, 3),
  WriteLatency: generateMetricSeries('WriteLatency', 60, 3, 4),
  DiskQueueDepth: generateMetricSeries('DiskQueueDepth', 60, 0.5, 1),
};

const mockQueries: RdsMysqlQueryEntry[] = [
  { query_digest: 'SELECT * FROM orders WHERE user_id = ?', query_text: 'SELECT * FROM orders WHERE user_id = ? AND created_at > ? ORDER BY id DESC LIMIT 50', exec_count: 15234, total_latency_ms: 245678, avg_latency_ms: 16.1, rows_examined: 305000, rows_sent: 15234, full_scans: 0 },
  { query_digest: 'UPDATE sessions SET expires_at = ? WHERE id = ?', query_text: 'UPDATE sessions SET expires_at = ?, data = ? WHERE id = ? AND user_id = ?', exec_count: 8920, total_latency_ms: 134500, avg_latency_ms: 15.1, rows_examined: 8920, rows_sent: 0, full_scans: 0 },
  { query_digest: 'SELECT COUNT(*) FROM metrics WHERE ts > ?', query_text: 'SELECT COUNT(*) FROM metrics WHERE ts > ? AND service_name = ? GROUP BY minute(ts)', exec_count: 4320, total_latency_ms: 98700, avg_latency_ms: 22.9, rows_examined: 1250000, rows_sent: 4320, full_scans: 12 },
  { query_digest: 'INSERT INTO audit_log (action, user_id, ts) VALUES (?, ?, ?)', query_text: 'INSERT INTO audit_log (action, user_id, ts, details) VALUES (?, ?, ?, ?)', exec_count: 21500, total_latency_ms: 86000, avg_latency_ms: 4.0, rows_examined: 0, rows_sent: 0, full_scans: 0 },
  { query_digest: 'DELETE FROM temp_sessions WHERE expires_at < ?', query_text: 'DELETE FROM temp_sessions WHERE expires_at < NOW()', exec_count: 1440, total_latency_ms: 72300, avg_latency_ms: 50.2, rows_examined: 86400, rows_sent: 0, full_scans: 1 },
];

const mockEvents: RdsMysqlEvent[] = [
  { instance_id: 'inst-001', source_type: 'db-instance', event_category: 'backup', message: 'Backup completed successfully', timestamp: new Date(now.getTime() - 3600_000).toISOString() },
  { instance_id: 'inst-001', source_type: 'db-instance', event_category: 'configuration change', message: 'Parameter group modified: max_connections changed from 500 to 1000', timestamp: new Date(now.getTime() - 7200_000).toISOString() },
  { instance_id: 'inst-002', source_type: 'db-instance', event_category: 'failover', message: 'Replica has been promoted to primary', timestamp: new Date(now.getTime() - 14400_000).toISOString() },
  { instance_id: 'inst-001', source_type: 'db-instance', event_category: 'maintenance', message: 'OS patching scheduled for next maintenance window', timestamp: new Date(now.getTime() - 28800_000).toISOString() },
  { instance_id: 'inst-003', source_type: 'db-instance', event_category: 'recovery', message: 'Instance restored from snapshot', timestamp: new Date(now.getTime() - 43200_000).toISOString() },
];

const mockPiData: RdsMysqlPiMetric[] = [
  ...Array.from({ length: 60 }, (_, i) => [
    { metric: 'db.load.avg', dimension_group: 'db.wait_event_type', dimension_value: 'CPU', value: 2.5 + Math.random(), timestamp: new Date(hourAgo.getTime() + i * 60000).toISOString() },
    { metric: 'db.load.avg', dimension_group: 'db.wait_event_type', dimension_value: 'IO', value: 1.2 + Math.random() * 0.5, timestamp: new Date(hourAgo.getTime() + i * 60000).toISOString() },
    { metric: 'db.load.avg', dimension_group: 'db.wait_event_type', dimension_value: 'Lock', value: 0.3 + Math.random() * 0.2, timestamp: new Date(hourAgo.getTime() + i * 60000).toISOString() },
  ]).flat(),
];

const mockOverviewStats: AwsRdsMysqlOverviewStats = {
  totalInstances: 3,
  healthyInstances: 3,
  warningInstances: 0,
  criticalInstances: 0,
  mysqlInstances: 2,
  mariadbInstances: 1,
  replicaInstances: 1,
  totalStorage: 1100,
};

// ── API Endpoints ────────────────────────────────────────────────────────

export const DB_AWS_RDS_MYSQL_ENDPOINTS = {
  // Credentials
  LIST_CREDENTIALS: `${BASE}/credentials`,
  GET_CREDENTIAL: (id: string) => `${BASE}/credentials/${id}`,
  VALIDATE_CREDENTIAL: (id: string) => `${BASE}/credentials/${id}/validate`,
  // Instances
  LIST_INSTANCES: `${BASE}/instances`,
  GET_INSTANCE: (id: string) => `${BASE}/instances/${id}`,
  DISCOVER_INSTANCES: `${BASE}/instances/discover`,
  // Instance data
  METRICS: (id: string) => `${BASE}/instances/${id}/metrics`,
  QUERIES: (id: string) => `${BASE}/instances/${id}/queries`,
  SLOW_QUERIES: (id: string) => `${BASE}/instances/${id}/slow-queries`,
  EVENTS: (id: string) => `${BASE}/instances/${id}/events`,
  PI: (id: string) => `${BASE}/instances/${id}/performance-insights`,
  REPLICAS: (id: string) => `${BASE}/instances/${id}/replicas`,
  // Overview
  OVERVIEW: `${BASE}/overview`,
  HEALTH: `${BASE}/health`,
};

// ── API Functions ────────────────────────────────────────────────────────

export const dbMonitoringAwsRdsMysqlApi = {
  // Credentials
  async listCredentials(page?: number, limit?: number): Promise<AwsCredentialListResult> {
    if (config.useMock) return { items: [mockCredential], total: 1 };
    return iamClient.get(DB_AWS_RDS_MYSQL_ENDPOINTS.LIST_CREDENTIALS, { params: { page, limit } });
  },

  async getCredential(id: string): Promise<AwsCredential> {
    if (config.useMock) return mockCredential;
    return iamClient.get(DB_AWS_RDS_MYSQL_ENDPOINTS.GET_CREDENTIAL(id));
  },

  async createCredential(data: Partial<AwsCredential> & { secretAccessKey?: string }): Promise<{ id: string }> {
    if (config.useMock) return { id: 'cred-new-' + Date.now() };
    return iamClient.post(DB_AWS_RDS_MYSQL_ENDPOINTS.LIST_CREDENTIALS, data);
  },

  async updateCredential(id: string, data: Partial<AwsCredential> & { secretAccessKey?: string }): Promise<AwsCredential> {
    if (config.useMock) return { ...mockCredential, ...data };
    return iamClient.patch(DB_AWS_RDS_MYSQL_ENDPOINTS.GET_CREDENTIAL(id), data);
  },

  async deleteCredential(id: string): Promise<void> {
    if (config.useMock) return;
    return iamClient.delete(DB_AWS_RDS_MYSQL_ENDPOINTS.GET_CREDENTIAL(id));
  },

  async validateCredential(id: string): Promise<{ valid: boolean; accountId?: string }> {
    if (config.useMock) return { valid: true, accountId: '123456789012' };
    return iamClient.post(DB_AWS_RDS_MYSQL_ENDPOINTS.VALIDATE_CREDENTIAL(id));
  },

  // Instances
  async listInstances(params?: { status?: string; engine?: string; page?: number; limit?: number }): Promise<AwsRdsMysqlInstanceListResult> {
    if (config.useMock) return { items: mockInstances, total: mockInstances.length };
    return iamClient.get(DB_AWS_RDS_MYSQL_ENDPOINTS.LIST_INSTANCES, { params });
  },

  async getInstance(id: string): Promise<AwsRdsMysqlInstance> {
    if (config.useMock) return mockInstances[0];
    return iamClient.get(DB_AWS_RDS_MYSQL_ENDPOINTS.GET_INSTANCE(id));
  },

  async discoverInstances(credentialId: string, engineFilter?: string): Promise<DiscoverInstancesResult> {
    if (config.useMock) {
      return {
        candidates: [
          { dbInstanceIdentifier: 'discovered-mysql-1', engine: 'mysql', engineVersion: '8.0.36', dbInstanceClass: 'db.r5.large', dbStatus: 'available', endpoint: 'discovered-mysql-1.xxx.rds.amazonaws.com', multiAz: false, storageEncrypted: false, allocatedStorage: 200 },
        ],
        total: 1,
      };
    }
    return iamClient.get(DB_AWS_RDS_MYSQL_ENDPOINTS.DISCOVER_INSTANCES, { params: { credentialId, engineFilter } });
  },

  async registerInstance(data: { credentialId: string; dbInstanceIdentifier: string; displayName?: string }): Promise<{ id: string }> {
    if (config.useMock) return { id: 'inst-new-' + Date.now() };
    return iamClient.post(DB_AWS_RDS_MYSQL_ENDPOINTS.LIST_INSTANCES, data);
  },

  async updateInstance(id: string, data: Partial<AwsRdsMysqlInstance>): Promise<AwsRdsMysqlInstance> {
    if (config.useMock) return { ...mockInstances[0], ...data };
    return iamClient.patch(DB_AWS_RDS_MYSQL_ENDPOINTS.GET_INSTANCE(id), data);
  },

  async deleteInstance(id: string): Promise<void> {
    if (config.useMock) return;
    return iamClient.delete(DB_AWS_RDS_MYSQL_ENDPOINTS.GET_INSTANCE(id));
  },

  // Metrics
  async getMetrics(instanceId: string, metricNames: string[], start: string, end: string, step = '1m', source?: string): Promise<RdsMysqlMetricPoint[]> {
    if (config.useMock) {
      return metricNames.flatMap((name) => mockMetrics[name] ?? generateMetricSeries(name, 60, 50, 20));
    }
    return iamClient.get(DB_AWS_RDS_MYSQL_ENDPOINTS.METRICS(instanceId), { params: { metricNames: metricNames.join(','), start, end, step, source } });
  },

  // Queries
  async getQueries(instanceId: string, params?: { start?: string; end?: string; page?: number; limit?: number }): Promise<RdsMysqlQueryListResult> {
    if (config.useMock) return { items: mockQueries, total: mockQueries.length };
    return iamClient.get(DB_AWS_RDS_MYSQL_ENDPOINTS.QUERIES(instanceId), { params });
  },

  // Slow Queries
  async getSlowQueries(instanceId: string, params?: { start?: string; end?: string; minLatencyMs?: number; page?: number; limit?: number }): Promise<RdsMysqlQueryListResult> {
    if (config.useMock) return { items: mockQueries.filter((q) => q.avg_latency_ms > 10), total: 3 };
    return iamClient.get(DB_AWS_RDS_MYSQL_ENDPOINTS.SLOW_QUERIES(instanceId), { params });
  },

  // Events
  async getEvents(instanceId: string, params?: { start?: string; end?: string; eventCategory?: string; page?: number; limit?: number }): Promise<RdsMysqlEventListResult> {
    if (config.useMock) return { items: mockEvents, total: mockEvents.length };
    return iamClient.get(DB_AWS_RDS_MYSQL_ENDPOINTS.EVENTS(instanceId), { params });
  },

  // Performance Insights
  async getPerformanceInsights(instanceId: string, start: string, end: string, dimensionGroup?: string): Promise<RdsMysqlPiMetric[]> {
    if (config.useMock) return mockPiData;
    return iamClient.get(DB_AWS_RDS_MYSQL_ENDPOINTS.PI(instanceId), { params: { start, end, dimensionGroup } });
  },

  // Replicas
  async getReplicas(instanceId: string): Promise<{ replicas: AwsRdsMysqlInstance[] }> {
    if (config.useMock) return { replicas: [mockReplica] };
    return iamClient.get(DB_AWS_RDS_MYSQL_ENDPOINTS.REPLICAS(instanceId));
  },

  // Overview
  async getOverviewStats(): Promise<AwsRdsMysqlOverviewStats> {
    if (config.useMock) return mockOverviewStats;
    return iamClient.get(DB_AWS_RDS_MYSQL_ENDPOINTS.OVERVIEW);
  },
};
