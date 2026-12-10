import config from '@/config';
import { iamClient } from './iam';
import type {
  AwsRdsPostgresqlCredential,
  AwsRdsPostgresqlCredentialListResult,
  AwsRdsPostgresqlInstance,
  AwsRdsPostgresqlInstanceListResult,
  AwsRdsPostgresqlMetricSeries,
  AwsRdsPostgresqlMetricPoint,
  AwsRdsPostgresqlQueryEntry,
  AwsRdsPostgresqlEvent,
  AwsRdsPostgresqlPIResult,
  AwsRdsPostgresqlOverviewStats,
  AwsRdsPostgresqlReplicaInfo,
} from '@/types/db-monitoring-aws-rds-postgresql';

// ── Endpoint Constants ─────────────────────────────────────────────────────────

export const DB_AWS_RDS_POSTGRESQL_ENDPOINTS = {
  // Credentials
  LIST_CREDENTIALS: '/db-monitoring/aws-rds-postgresql/credentials',
  GET_CREDENTIAL: (id: string) => `/db-monitoring/aws-rds-postgresql/credentials/${id}`,
  CREATE_CREDENTIAL: '/db-monitoring/aws-rds-postgresql/credentials',
  UPDATE_CREDENTIAL: (id: string) => `/db-monitoring/aws-rds-postgresql/credentials/${id}`,
  DELETE_CREDENTIAL: (id: string) => `/db-monitoring/aws-rds-postgresql/credentials/${id}`,
  VALIDATE_CREDENTIAL: (id: string) => `/db-monitoring/aws-rds-postgresql/credentials/${id}/validate`,
  // Instances
  LIST_INSTANCES: '/db-monitoring/aws-rds-postgresql/instances',
  GET_INSTANCE: (id: string) => `/db-monitoring/aws-rds-postgresql/instances/${id}`,
  CREATE_INSTANCE: '/db-monitoring/aws-rds-postgresql/instances',
  UPDATE_INSTANCE: (id: string) => `/db-monitoring/aws-rds-postgresql/instances/${id}`,
  DELETE_INSTANCE: (id: string) => `/db-monitoring/aws-rds-postgresql/instances/${id}`,
  DISCOVER_INSTANCES: '/db-monitoring/aws-rds-postgresql/instances/discover',
  // Monitoring data
  METRICS: (id: string) => `/db-monitoring/aws-rds-postgresql/instances/${id}/metrics`,
  QUERIES: (id: string) => `/db-monitoring/aws-rds-postgresql/instances/${id}/queries`,
  SLOW_QUERIES: (id: string) => `/db-monitoring/aws-rds-postgresql/instances/${id}/slow-queries`,
  EVENTS: (id: string) => `/db-monitoring/aws-rds-postgresql/instances/${id}/events`,
  PERFORMANCE_INSIGHTS: (id: string) => `/db-monitoring/aws-rds-postgresql/instances/${id}/performance-insights`,
  REPLICAS: (id: string) => `/db-monitoring/aws-rds-postgresql/instances/${id}/replicas`,
  // Overview
  OVERVIEW: '/db-monitoring/aws-rds-postgresql/overview',
};

// ── Time Helpers ───────────────────────────────────────────────────────────────

const now = new Date();
const hourAgo = new Date(now.getTime() - 3600_000);
const twoHoursAgo = new Date(now.getTime() - 7200_000);
const dayAgo = new Date(now.getTime() - 86400_000);

// ── Mock Data: Credentials ─────────────────────────────────────────────────────

const mockCredentials: AwsRdsPostgresqlCredential[] = [
  {
    id: 'cred-rds-pg-001',
    organizationId: 'a0000000-0000-0000-0000-000000000001',
    name: 'Production AWS Credentials',
    credentialType: 'access_key',
    accessKeyId: '***REDACTED-AWS-KEY***',
    region: 'us-east-1',
    isValid: true,
    lastValidatedAt: new Date(now.getTime() - 1800_000).toISOString(),
    createdAt: '2025-06-01T10:00:00Z',
    updatedAt: now.toISOString(),
  },
  {
    id: 'cred-rds-pg-002',
    organizationId: 'a0000000-0000-0000-0000-000000000001',
    name: 'Staging Role Assumption',
    credentialType: 'role_assumption',
    roleArn: 'arn:aws:iam::123456789012:role/TelemetryFlowRDSMonitoring',
    region: 'us-west-2',
    isValid: true,
    lastValidatedAt: new Date(now.getTime() - 3600_000).toISOString(),
    createdAt: '2025-08-15T14:00:00Z',
    updatedAt: now.toISOString(),
  },
];

// ── Mock Data: Instances ──────────────────────────────────────────────────────

const mockInstances: AwsRdsPostgresqlInstance[] = [
  {
    id: 'rds-pg-inst-001',
    organizationId: 'a0000000-0000-0000-0000-000000000001',
    credentialId: 'cred-rds-pg-001',
    dbInstanceIdentifier: 'tf-prod-rds-pg-primary',
    displayName: 'Production Primary',
    engine: 'postgres',
    engineVersion: '16.4',
    dbInstanceClass: 'db.r6g.xlarge',
    storageType: 'gp3',
    allocatedStorage: 500,
    maxAllocatedStorage: 2000,
    multiAz: true,
    availabilityZone: 'us-east-1a',
    endpointAddress: 'tf-prod-rds-pg-primary.c1a2b3c4d5e6.us-east-1.rds.amazonaws.com',
    endpointPort: 5432,
    vpcId: 'vpc-0abc123def456',
    enhancedMonitoringEnabled: true,
    performanceInsightsEnabled: true,
    status: 'available',
    readReplicaSourceIdentifier: undefined,
    readReplicaIdentifiers: ['tf-prod-rds-pg-replica-1'],
    deletionProtection: true,
    collectionEnabled: true,
    createdAt: '2024-03-10T08:00:00Z',
    updatedAt: now.toISOString(),
  },
  {
    id: 'rds-pg-inst-002',
    organizationId: 'a0000000-0000-0000-0000-000000000001',
    credentialId: 'cred-rds-pg-001',
    dbInstanceIdentifier: 'tf-prod-rds-pg-replica-1',
    displayName: 'Production Read Replica',
    engine: 'postgres',
    engineVersion: '16.4',
    dbInstanceClass: 'db.r6g.large',
    storageType: 'gp3',
    allocatedStorage: 500,
    maxAllocatedStorage: 2000,
    multiAz: false,
    availabilityZone: 'us-east-1b',
    endpointAddress: 'tf-prod-rds-pg-replica-1.c1a2b3c4d5e6.us-east-1.rds.amazonaws.com',
    endpointPort: 5432,
    vpcId: 'vpc-0abc123def456',
    enhancedMonitoringEnabled: true,
    performanceInsightsEnabled: true,
    status: 'available',
    readReplicaSourceIdentifier: 'tf-prod-rds-pg-primary',
    readReplicaIdentifiers: [],
    deletionProtection: true,
    collectionEnabled: true,
    createdAt: '2024-03-10T08:30:00Z',
    updatedAt: now.toISOString(),
  },
  {
    id: 'rds-pg-inst-003',
    organizationId: 'a0000000-0000-0000-0000-000000000001',
    credentialId: 'cred-rds-pg-002',
    dbInstanceIdentifier: 'tf-staging-rds-pg',
    displayName: 'Staging PostgreSQL',
    engine: 'postgres',
    engineVersion: '15.8',
    dbInstanceClass: 'db.t3.medium',
    storageType: 'gp3',
    allocatedStorage: 100,
    maxAllocatedStorage: 500,
    multiAz: false,
    availabilityZone: 'us-west-2a',
    endpointAddress: 'tf-staging-rds-pg.x7y8z9w0.us-west-2.rds.amazonaws.com',
    endpointPort: 5432,
    vpcId: 'vpc-0xyz789abc012',
    enhancedMonitoringEnabled: false,
    performanceInsightsEnabled: false,
    status: 'available',
    readReplicaSourceIdentifier: undefined,
    readReplicaIdentifiers: [],
    deletionProtection: false,
    collectionEnabled: true,
    createdAt: '2025-01-20T12:00:00Z',
    updatedAt: now.toISOString(),
  },
];

// ── Mock Data: Metrics ────────────────────────────────────────────────────────

function generateMetricPoints(count: number, baseValue: number, variance: number): AwsRdsPostgresqlMetricPoint[] {
  return Array.from({ length: count }, (_, i) => ({
    timestamp: new Date(hourAgo.getTime() + i * (3600_000 / count)).toISOString(),
    value: Math.round((baseValue + (Math.random() - 0.5) * variance) * 100) / 100,
  }));
}

const mockMetricSeries: AwsRdsPostgresqlMetricSeries[] = [
  { metricName: 'CPUUtilization', source: 'cloudwatch', points: generateMetricPoints(60, 32.5, 15) },
  { metricName: 'DatabaseConnections', source: 'cloudwatch', points: generateMetricPoints(60, 85, 25) },
  { metricName: 'FreeableMemory', source: 'cloudwatch', points: generateMetricPoints(60, 12288, 3072) },
  { metricName: 'FreeStorageSpace', source: 'cloudwatch', points: generateMetricPoints(60, 375809638400, 10737418240) },
  { metricName: 'ReadIOPS', source: 'cloudwatch', points: generateMetricPoints(60, 450, 150) },
  { metricName: 'WriteIOPS', source: 'cloudwatch', points: generateMetricPoints(60, 280, 100) },
  { metricName: 'ReadLatency', source: 'cloudwatch', points: generateMetricPoints(60, 0.85, 0.4) },
  { metricName: 'WriteLatency', source: 'cloudwatch', points: generateMetricPoints(60, 1.2, 0.5) },
  { metricName: 'ReadThroughput', source: 'cloudwatch', points: generateMetricPoints(60, 15728640, 5242880) },
  { metricName: 'WriteThroughput', source: 'cloudwatch', points: generateMetricPoints(60, 8388608, 3145728) },
  { metricName: 'NetworkReceiveThroughput', source: 'cloudwatch', points: generateMetricPoints(60, 2097152, 1048576) },
  { metricName: 'NetworkTransmitThroughput', source: 'cloudwatch', points: generateMetricPoints(60, 4194304, 1572864) },
  { metricName: 'DiskQueueDepth', source: 'cloudwatch', points: generateMetricPoints(60, 1.5, 1.2) },
  { metricName: 'ReplicaLag', source: 'cloudwatch', points: generateMetricPoints(60, 0.012, 0.008) },
  { metricName: 'MaximumUsedTransactionIDs', source: 'cloudwatch', points: generateMetricPoints(60, 520000000, 50000000) },
  { metricName: 'SwapUsage', source: 'cloudwatch', points: generateMetricPoints(60, 0, 0) },
  { metricName: 'os.cpuUtilization', source: 'enhanced_monitoring', points: generateMetricPoints(60, 34.2, 12) },
  { metricName: 'os.freeMemory', source: 'enhanced_monitoring', points: generateMetricPoints(60, 8912896000, 2147483648) },
  { metricName: 'os.diskReadIO', source: 'enhanced_monitoring', points: generateMetricPoints(60, 1250, 500) },
  { metricName: 'os.diskWriteIO', source: 'enhanced_monitoring', points: generateMetricPoints(60, 890, 300) },
];

// ── Mock Data: Queries (pg_stat_statements) ───────────────────────────────────

const mockQueries: AwsRdsPostgresqlQueryEntry[] = [
  {
    queryId: 'pgss-001',
    queryText: 'SELECT u.id, u.name, u.email FROM users u WHERE u.status = $1 AND u.created_at > $2 ORDER BY u.name LIMIT 50',
    databaseName: 'app_production',
    user: 'app_user',
    source: 'pg_stat_statements',
    execCount: 45230,
    totalLatencyMs: 542760,
    avgLatencyMs: 12.0,
    rowsProcessed: 904600,
    sharedBlksHit: 8420000,
    sharedBlksRead: 12000,
    tempBlksWritten: 0,
    walRecords: 0,
    walBytes: 0,
  },
  {
    queryId: 'pgss-002',
    queryText: 'UPDATE orders SET status = $1, updated_at = NOW() WHERE id = $2',
    databaseName: 'app_production',
    user: 'app_user',
    source: 'pg_stat_statements',
    execCount: 28450,
    totalLatencyMs: 199150,
    avgLatencyMs: 7.0,
    rowsProcessed: 28450,
    sharedBlksHit: 85350,
    sharedBlksRead: 14200,
    tempBlksWritten: 0,
    walRecords: 56900,
    walBytes: 14225000,
  },
  {
    queryId: 'pgss-003',
    queryText: 'SELECT COUNT(*) FROM sessions WHERE user_id = $1 AND expires_at > NOW()',
    databaseName: 'app_production',
    user: 'app_user',
    source: 'pg_stat_statements',
    execCount: 62800,
    totalLatencyMs: 125600,
    avgLatencyMs: 2.0,
    rowsProcessed: 62800,
    sharedBlksHit: 1256000,
    sharedBlksRead: 6280,
    tempBlksWritten: 0,
    walRecords: 0,
    walBytes: 0,
  },
  {
    queryId: 'pgss-004',
    queryText: 'INSERT INTO audit_log (action, resource_type, resource_id, user_id, timestamp) VALUES ($1, $2, $3, $4, $5)',
    databaseName: 'app_production',
    user: 'app_user',
    source: 'pg_stat_statements',
    execCount: 120500,
    totalLatencyMs: 253050,
    avgLatencyMs: 2.1,
    rowsProcessed: 120500,
    sharedBlksHit: 120500,
    sharedBlksRead: 0,
    tempBlksWritten: 0,
    walRecords: 241000,
    walBytes: 48200000,
  },
  {
    queryId: 'pgss-005',
    queryText: 'SELECT p.*, c.name AS category_name FROM products p JOIN categories c ON p.category_id = c.id WHERE c.id = ANY($1) ORDER BY p.created_at DESC LIMIT 100',
    databaseName: 'app_production',
    user: 'app_user',
    source: 'pg_stat_statements',
    execCount: 8500,
    totalLatencyMs: 144500,
    avgLatencyMs: 17.0,
    rowsProcessed: 425000,
    sharedBlksHit: 5100000,
    sharedBlksRead: 85000,
    tempBlksWritten: 4200,
    walRecords: 0,
    walBytes: 0,
  },
  {
    queryId: 'pgss-006',
    queryText: 'DELETE FROM notifications WHERE read_at < NOW() - INTERVAL \'30 days\' LIMIT 1000',
    databaseName: 'app_production',
    user: 'maintenance_user',
    source: 'pg_stat_statements',
    execCount: 720,
    totalLatencyMs: 104400,
    avgLatencyMs: 145.0,
    rowsProcessed: 720000,
    sharedBlksHit: 1080000,
    sharedBlksRead: 216000,
    tempBlksWritten: 50000,
    walRecords: 720000,
    walBytes: 360000000,
  },
  {
    queryId: 'pgss-007',
    queryText: 'SELECT r.*, u.name AS reviewer_name FROM reviews r JOIN users u ON r.user_id = u.id WHERE r.product_id = $1 ORDER BY r.created_at DESC LIMIT 20',
    databaseName: 'app_production',
    user: 'app_user',
    source: 'pg_stat_statements',
    execCount: 15200,
    totalLatencyMs: 288800,
    avgLatencyMs: 19.0,
    rowsProcessed: 304000,
    sharedBlksHit: 2736000,
    sharedBlksRead: 76000,
    tempBlksWritten: 0,
    walRecords: 0,
    walBytes: 0,
  },
  {
    queryId: 'pgss-008',
    queryText: 'COMMIT',
    databaseName: 'app_production',
    user: 'app_user',
    source: 'pg_stat_statements',
    execCount: 195000,
    totalLatencyMs: 117000,
    avgLatencyMs: 0.6,
    rowsProcessed: 0,
    sharedBlksHit: 0,
    sharedBlksRead: 0,
    tempBlksWritten: 0,
    walRecords: 0,
    walBytes: 0,
  },
];

// ── Mock Data: Slow Queries ───────────────────────────────────────────────────

const mockSlowQueries: AwsRdsPostgresqlQueryEntry[] = [
  {
    queryId: 'slow-001',
    queryText: 'SELECT n.id, n.title, n.body, u.name FROM notifications n JOIN users u ON n.user_id = u.id WHERE n.created_at BETWEEN $1 AND $2 ORDER BY n.created_at DESC',
    databaseName: 'app_production',
    user: 'report_service',
    source: 'pg_stat_statements',
    execCount: 12,
    totalLatencyMs: 18432,
    avgLatencyMs: 1536.0,
    rowsProcessed: 144000,
    sharedBlksHit: 72000,
    sharedBlksRead: 288000,
    tempBlksWritten: 48000,
    walRecords: 0,
    walBytes: 0,
  },
  {
    queryId: 'slow-002',
    queryText: 'SELECT o.id, o.total, oi.product_id, oi.quantity FROM orders o JOIN order_items oi ON o.id = oi.order_id WHERE o.created_at > $1 AND o.status = $2',
    databaseName: 'app_production',
    user: 'analytics_service',
    source: 'pg_stat_statements',
    execCount: 8,
    totalLatencyMs: 8240,
    avgLatencyMs: 1030.0,
    rowsProcessed: 320000,
    sharedBlksHit: 2560000,
    sharedBlksRead: 640000,
    tempBlksWritten: 24000,
    walRecords: 0,
    walBytes: 0,
  },
  {
    queryId: 'slow-003',
    queryText: 'VACUUM (ANALYZE, VERBOSE) public.notifications',
    databaseName: 'app_production',
    user: 'rdsadmin',
    source: 'pg_stat_statements',
    execCount: 4,
    totalLatencyMs: 6800,
    avgLatencyMs: 1700.0,
    rowsProcessed: 0,
    sharedBlksHit: 1200000,
    sharedBlksRead: 800000,
    tempBlksWritten: 0,
    walRecords: 0,
    walBytes: 0,
  },
];

// ── Mock Data: Events ─────────────────────────────────────────────────────────

const mockEvents: AwsRdsPostgresqlEvent[] = [
  {
    timestamp: new Date(now.getTime() - 300000).toISOString(),
    sourceType: 'db-instance',
    eventCategory: 'notification',
    message: 'DB instance restored from snapshot tf-prod-rds-pg-snapshot-20260510',
  },
  {
    timestamp: new Date(now.getTime() - 1800000).toISOString(),
    sourceType: 'db-instance',
    eventCategory: 'configuration',
    message: 'Modified parameter group parameters: shared_preload_libraries = pg_stat_statements',
  },
  {
    timestamp: new Date(now.getTime() - 3600000).toISOString(),
    sourceType: 'db-instance',
    eventCategory: 'maintenance',
    message: 'OS patching completed for DB instance tf-prod-rds-pg-primary',
  },
  {
    timestamp: new Date(now.getTime() - 7200000).toISOString(),
    sourceType: 'db-instance',
    eventCategory: 'notification',
    message: 'Storage threshold exceeded 80% for DB instance tf-staging-rds-pg',
  },
  {
    timestamp: new Date(now.getTime() - 14400_000).toISOString(),
    sourceType: 'db-instance',
    eventCategory: 'configuration',
    message: 'Multi-AZ failover completed from us-east-1b to us-east-1a',
  },
  {
    timestamp: new Date(now.getTime() - 28800_000).toISOString(),
    sourceType: 'db-instance',
    eventCategory: 'creation',
    message: 'Read replica tf-prod-rds-pg-replica-1 created from tf-prod-rds-pg-primary',
  },
  {
    timestamp: new Date(dayAgo.getTime()).toISOString(),
    sourceType: 'db-instance',
    eventCategory: 'maintenance',
    message: 'Automatic backup completed for DB instance tf-prod-rds-pg-primary',
  },
  {
    timestamp: new Date(dayAgo.getTime() - 3600_000).toISOString(),
    sourceType: 'db-parameter-group',
    eventCategory: 'configuration',
    message: 'Parameter group tf-pg-params modified: work_mem changed from 4MB to 16MB',
  },
];

// ── Mock Data: Performance Insights ───────────────────────────────────────────

function generatePIPoints(count: number, baseValue: number, variance: number): AwsRdsPostgresqlPIResult[] {
  return Array.from({ length: count }, (_, i) => ({
    timestamp: new Date(hourAgo.getTime() + i * (3600_000 / count)).toISOString(),
    metric: 'db.load.avg',
    dimensionGroup: 'topSql',
    dimensionValue: `query-${i % 5 + 1}`,
    value: Math.max(0, Math.round((baseValue + (Math.random() - 0.5) * variance) * 100) / 100),
  }));
}

const mockPIData: AwsRdsPostgresqlPIResult[] = [
  ...generatePIPoints(60, 2.5, 1.5),
  ...Array.from({ length: 60 }, (_, i) => ({
    timestamp: new Date(hourAgo.getTime() + i * (3600_000 / 60)).toISOString(),
    metric: 'db.load.avg',
    dimensionGroup: 'waitEvent',
    dimensionValue: ['CPU', 'IO:DataFileRead', 'Lock:Relation', 'LWLock:BufferMapping', 'IO:WALWrite'][i % 5],
    value: Math.max(0, Math.round((1.2 + Math.random() * 2) * 100) / 100),
  })),
];

// ── Mock Data: Overview Stats ─────────────────────────────────────────────────

const mockOverviewStats: AwsRdsPostgresqlOverviewStats = {
  totalInstances: 3,
  healthyInstances: 3,
  warningInstances: 0,
  criticalInstances: 0,
  avgCpu: 32.5,
  totalConnections: 187,
  totalStorage: 1100,
  highLagCount: 0,
  maxTransactionIdUsage: 520000000,
};

// ── Mock Data: Replicas ───────────────────────────────────────────────────────

const mockReplicas: AwsRdsPostgresqlReplicaInfo[] = [
  {
    instanceId: 'rds-pg-inst-002',
    replicaLag: 0.012,
    replicationState: 'streaming',
    applicationName: 'tf-prod-rds-pg-replica-1',
    clientAddr: '10.0.2.45',
  },
];

// ── API Functions ─────────────────────────────────────────────────────────────

export const dbMonitoringAwsRdsPostgresqlApi = {
  // ── Credentials ──────────────────────────────────────────────────────────────

  async listCredentials(): Promise<AwsRdsPostgresqlCredentialListResult> {
    if (config.useMock) return { credentials: mockCredentials, total: mockCredentials.length };
    const res = await iamClient.get<AwsRdsPostgresqlCredentialListResult>(DB_AWS_RDS_POSTGRESQL_ENDPOINTS.LIST_CREDENTIALS);
    return res;
  },

  async getCredential(id: string): Promise<AwsRdsPostgresqlCredential> {
    if (config.useMock) return mockCredentials[0];
    const res = await iamClient.get<AwsRdsPostgresqlCredential>(DB_AWS_RDS_POSTGRESQL_ENDPOINTS.GET_CREDENTIAL(id));
    return res;
  },

  async createCredential(payload: Partial<AwsRdsPostgresqlCredential>): Promise<AwsRdsPostgresqlCredential> {
    if (config.useMock) {
      const newCred: AwsRdsPostgresqlCredential = {
        id: 'cred-rds-pg-' + Date.now(),
        organizationId: 'a0000000-0000-0000-0000-000000000001',
        name: payload.name ?? 'New Credential',
        credentialType: payload.credentialType ?? 'access_key',
        accessKeyId: payload.accessKeyId,
        roleArn: payload.roleArn,
        region: payload.region ?? 'us-east-1',
        isValid: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      return newCred;
    }
    const res = await iamClient.post<AwsRdsPostgresqlCredential>(DB_AWS_RDS_POSTGRESQL_ENDPOINTS.CREATE_CREDENTIAL, payload);
    return res;
  },

  async updateCredential(id: string, payload: Partial<AwsRdsPostgresqlCredential>): Promise<AwsRdsPostgresqlCredential> {
    if (config.useMock) return { ...mockCredentials[0], ...payload };
    const res = await iamClient.put<AwsRdsPostgresqlCredential>(DB_AWS_RDS_POSTGRESQL_ENDPOINTS.UPDATE_CREDENTIAL(id), payload);
    return res;
  },

  async deleteCredential(id: string): Promise<void> {
    if (config.useMock) return;
    await iamClient.delete(DB_AWS_RDS_POSTGRESQL_ENDPOINTS.DELETE_CREDENTIAL(id));
  },

  async validateCredential(id: string): Promise<{ isValid: boolean; message: string }> {
    if (config.useMock) return { isValid: true, message: 'Credential validated successfully' };
    const res = await iamClient.post<{ isValid: boolean; message: string }>(DB_AWS_RDS_POSTGRESQL_ENDPOINTS.VALIDATE_CREDENTIAL(id));
    return res;
  },

  // ── Instances ───────────────────────────────────────────────────────────────

  async listInstances(): Promise<AwsRdsPostgresqlInstanceListResult> {
    if (config.useMock) return { instances: mockInstances, total: mockInstances.length };
    const res = await iamClient.get<AwsRdsPostgresqlInstanceListResult>(DB_AWS_RDS_POSTGRESQL_ENDPOINTS.LIST_INSTANCES);
    return res;
  },

  async getInstance(id: string): Promise<AwsRdsPostgresqlInstance> {
    if (config.useMock) return mockInstances.find((i) => i.id === id) ?? mockInstances[0];
    const res = await iamClient.get<AwsRdsPostgresqlInstance>(DB_AWS_RDS_POSTGRESQL_ENDPOINTS.GET_INSTANCE(id));
    return res;
  },

  async createInstance(payload: Partial<AwsRdsPostgresqlInstance>): Promise<AwsRdsPostgresqlInstance> {
    if (config.useMock) {
      const newInst: AwsRdsPostgresqlInstance = {
        id: 'rds-pg-inst-' + Date.now(),
        organizationId: 'a0000000-0000-0000-0000-000000000001',
        credentialId: payload.credentialId ?? 'cred-rds-pg-001',
        dbInstanceIdentifier: payload.dbInstanceIdentifier ?? 'new-rds-pg-instance',
        engine: 'postgres',
        engineVersion: payload.engineVersion ?? '16.4',
        dbInstanceClass: payload.dbInstanceClass ?? 'db.r6g.large',
        storageType: payload.storageType ?? 'gp3',
        allocatedStorage: payload.allocatedStorage ?? 100,
        multiAz: payload.multiAz ?? false,
        availabilityZone: payload.availabilityZone ?? 'us-east-1a',
        endpointAddress: payload.endpointAddress ?? '',
        endpointPort: 5432,
        enhancedMonitoringEnabled: false,
        performanceInsightsEnabled: false,
        status: 'creating',
        readReplicaIdentifiers: [],
        deletionProtection: false,
        collectionEnabled: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      return newInst;
    }
    const res = await iamClient.post<AwsRdsPostgresqlInstance>(DB_AWS_RDS_POSTGRESQL_ENDPOINTS.CREATE_INSTANCE, payload);
    return res;
  },

  async updateInstance(id: string, payload: Partial<AwsRdsPostgresqlInstance>): Promise<AwsRdsPostgresqlInstance> {
    if (config.useMock) return { ...mockInstances[0], ...payload };
    const res = await iamClient.put<AwsRdsPostgresqlInstance>(DB_AWS_RDS_POSTGRESQL_ENDPOINTS.UPDATE_INSTANCE(id), payload);
    return res;
  },

  async deleteInstance(id: string): Promise<void> {
    if (config.useMock) return;
    await iamClient.delete(DB_AWS_RDS_POSTGRESQL_ENDPOINTS.DELETE_INSTANCE(id));
  },

  async discoverInstances(credentialId: string): Promise<AwsRdsPostgresqlInstance[]> {
    if (config.useMock) return mockInstances;
    const res = await iamClient.post<AwsRdsPostgresqlInstance[]>(DB_AWS_RDS_POSTGRESQL_ENDPOINTS.DISCOVER_INSTANCES, { credentialId });
    return res;
  },

  // ── Monitoring Data ─────────────────────────────────────────────────────────

  async getMetrics(instanceId: string, params?: { metricName?: string; from?: string; to?: string }): Promise<AwsRdsPostgresqlMetricSeries[]> {
    if (config.useMock) {
      let series = [...mockMetricSeries];
      if (params?.metricName) series = series.filter((s) => s.metricName === params.metricName);
      return series;
    }
    const res = await iamClient.get<any>(DB_AWS_RDS_POSTGRESQL_ENDPOINTS.METRICS(instanceId), { params });
    const data: any = res.data ?? res;
    // Backend may return flat array; group into AwsRdsPostgresqlMetricSeries[]
    if (Array.isArray(data)) {
      const grouped = new Map<string, AwsRdsPostgresqlMetricSeries>();
      for (const point of data) {
        const name = point.metricName ?? point.metric_name ?? '';
        if (!grouped.has(name)) {
          grouped.set(name, { metricName: name, source: point.source ?? 'cloudwatch', points: [] });
        }
        grouped.get(name)!.points.push({ timestamp: point.timestamp, value: Number(point.value ?? point.avgValue) });
      }
      return Array.from(grouped.values());
    }
    if (data?.series) return data.series;
    return data;
  },

  async getQueries(instanceId: string, params?: { limit?: number; sortBy?: string }): Promise<AwsRdsPostgresqlQueryEntry[]> {
    if (config.useMock) {
      const limit = params?.limit ?? 20;
      return mockQueries.slice(0, limit);
    }
    const res = await iamClient.get<AwsRdsPostgresqlQueryEntry[]>(DB_AWS_RDS_POSTGRESQL_ENDPOINTS.QUERIES(instanceId), { params });
    return res;
  },

  async getSlowQueries(instanceId: string, params?: { thresholdMs?: number; limit?: number }): Promise<AwsRdsPostgresqlQueryEntry[]> {
    if (config.useMock) return mockSlowQueries;
    const res = await iamClient.get<AwsRdsPostgresqlQueryEntry[]>(DB_AWS_RDS_POSTGRESQL_ENDPOINTS.SLOW_QUERIES(instanceId), { params });
    return res;
  },

  async getEvents(instanceId: string, params?: { from?: string; to?: string }): Promise<AwsRdsPostgresqlEvent[]> {
    if (config.useMock) return mockEvents;
    const res = await iamClient.get<AwsRdsPostgresqlEvent[]>(DB_AWS_RDS_POSTGRESQL_ENDPOINTS.EVENTS(instanceId), { params });
    return res;
  },

  async getPerformanceInsights(instanceId: string, params?: { from?: string; to?: string }): Promise<AwsRdsPostgresqlPIResult[]> {
    if (config.useMock) return mockPIData;
    const res = await iamClient.get<AwsRdsPostgresqlPIResult[]>(DB_AWS_RDS_POSTGRESQL_ENDPOINTS.PERFORMANCE_INSIGHTS(instanceId), { params });
    return res;
  },

  async getReplicas(instanceId: string): Promise<AwsRdsPostgresqlReplicaInfo[]> {
    if (config.useMock) return mockReplicas;
    const res = await iamClient.get<AwsRdsPostgresqlReplicaInfo[]>(DB_AWS_RDS_POSTGRESQL_ENDPOINTS.REPLICAS(instanceId));
    return res;
  },

  async getOverview(): Promise<AwsRdsPostgresqlOverviewStats> {
    if (config.useMock) return mockOverviewStats;
    const res = await iamClient.get<AwsRdsPostgresqlOverviewStats>(DB_AWS_RDS_POSTGRESQL_ENDPOINTS.OVERVIEW);
    return res;
  },

  async runAiAnalysis(_instanceId: string): Promise<{ analysis: string }> {
    if (config.useMock) return { analysis: 'AI analysis is not yet available for this instance.' };
    const res = await iamClient.post<{ analysis: string }>(`/db-monitoring/aws-rds-postgresql/instances/${_instanceId}/ai-analysis`);
    return res;
  },
};
