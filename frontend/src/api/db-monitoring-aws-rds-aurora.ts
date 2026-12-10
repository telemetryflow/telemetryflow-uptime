import config from '@/config';
import { iamClient } from './iam';
import type {
  AuroraCluster,
  AuroraClusterListResult,
  AuroraTopology,
  AuroraMetricPoint,
  AuroraPerformanceInsights,
  AuroraServerlessStatus,
  AuroraGlobalDatabase,
  AuroraFeatures,
  AuroraEventListResult,
  AwsRdsAuroraOverviewStats,
} from '@/types/db-monitoring-aws-rds-aurora';

const BASE = '/db-monitoring/aws-rds-aurora';

const now = new Date();
const hourAgo = new Date(now.getTime() - 3600_000);
const dayAgo = new Date(now.getTime() - 86400_000);

// ── Mock Data ───────────────────────────────────────────────────────────────────

const mockMySQLCluster: AuroraCluster = {
  id: 'aurora-cluster-001',
  organizationId: 'a0000000-0000-0000-0000-000000000001',
  clusterIdentifier: 'tf-prod-aurora-mysql',
  clusterArn: 'arn:aws:rds:us-east-1:123456789012:cluster:tf-prod-aurora-mysql',
  engineType: 'aurora-mysql',
  engineVersion: '8.0.mysql_aurora.3.05.2',
  clusterStatus: 'available',
  writerInstanceId: 'tf-prod-aurora-mysql-node-1',
  readerInstanceIds: ['tf-prod-aurora-mysql-node-2', 'tf-prod-aurora-mysql-node-3'],
  clusterEndpoint: 'tf-prod-aurora-mysql.cluster-abcdefghijkl.us-east-1.rds.amazonaws.com',
  readerEndpoint: 'tf-prod-aurora-mysql.cluster-ro-abcdefghijkl.us-east-1.rds.amazonaws.com',
  customEndpoints: [],
  availabilityZones: ['us-east-1a', 'us-east-1b', 'us-east-1c'],
  isServerlessV2: false,
  isGlobalDatabase: false,
  backtrackWindow: 86400,
  parallelQueryEnabled: true,
  instanceCount: 3,
  lastTopologySyncAt: now.toISOString(),
  createdAt: '2024-06-15T10:00:00Z',
  updatedAt: now.toISOString(),
};

const mockPGCluster: AuroraCluster = {
  id: 'aurora-cluster-002',
  organizationId: 'a0000000-0000-0000-0000-000000000001',
  clusterIdentifier: 'tf-prod-aurora-pg',
  clusterArn: 'arn:aws:rds:us-east-1:123456789012:cluster:tf-prod-aurora-pg',
  engineType: 'aurora-postgresql',
  engineVersion: '16.4',
  clusterStatus: 'available',
  writerInstanceId: 'tf-prod-aurora-pg-node-1',
  readerInstanceIds: ['tf-prod-aurora-pg-reader-1'],
  clusterEndpoint: 'tf-prod-aurora-pg.cluster-abcdefghijkl.us-east-1.rds.amazonaws.com',
  readerEndpoint: 'tf-prod-aurora-pg.cluster-ro-abcdefghijkl.us-east-1.rds.amazonaws.com',
  customEndpoints: [],
  availabilityZones: ['us-east-1a', 'us-east-1b'],
  isServerlessV2: true,
  minAcu: 0.5,
  maxAcu: 16,
  isGlobalDatabase: true,
  backtrackWindow: undefined,
  parallelQueryEnabled: false,
  instanceCount: 2,
  lastTopologySyncAt: now.toISOString(),
  createdAt: '2025-01-20T14:30:00Z',
  updatedAt: now.toISOString(),
};

const mockStagingCluster: AuroraCluster = {
  id: 'aurora-cluster-003',
  organizationId: 'a0000000-0000-0000-0000-000000000001',
  clusterIdentifier: 'tf-staging-aurora-mysql',
  clusterArn: 'arn:aws:rds:eu-west-1:123456789012:cluster:tf-staging-aurora-mysql',
  engineType: 'aurora-mysql',
  engineVersion: '8.0.mysql_aurora.3.05.2',
  clusterStatus: 'modifying',
  writerInstanceId: 'tf-staging-aurora-mysql-writer',
  readerInstanceIds: ['tf-staging-aurora-mysql-reader'],
  clusterEndpoint: 'tf-staging-aurora-mysql.cluster-ghijkl456.eu-west-1.rds.amazonaws.com',
  readerEndpoint: 'tf-staging-aurora-mysql.cluster-ro-ghijkl456.eu-west-1.rds.amazonaws.com',
  customEndpoints: [],
  availabilityZones: ['eu-west-1a', 'eu-west-1b'],
  isServerlessV2: false,
  isGlobalDatabase: false,
  backtrackWindow: 43200,
  parallelQueryEnabled: false,
  instanceCount: 2,
  lastTopologySyncAt: new Date(now.getTime() - 300000).toISOString(),
  createdAt: '2025-08-10T08:00:00Z',
  updatedAt: now.toISOString(),
};

const mockClusters: AuroraCluster[] = [mockMySQLCluster, mockPGCluster, mockStagingCluster];

function generateMetricPoints(
  metricName: string,
  clusterIdentifier: string,
  instanceIdentifier: string,
  count: number,
  baseValue: number,
  variance: number,
): AuroraMetricPoint[] {
  return Array.from({ length: count }, (_, i) => ({
    timestamp: new Date(hourAgo.getTime() + i * (3600_000 / count)).toISOString(),
    clusterIdentifier,
    instanceIdentifier,
    metricName,
    avgValue: Math.round((baseValue + (Math.random() - 0.5) * variance) * 100) / 100,
    minValue: Math.round((baseValue - variance * 0.3) * 100) / 100,
    maxValue: Math.round((baseValue + variance * 0.7) * 100) / 100,
    count: 60,
  }));
}

const mockMySQLMetrics: AuroraMetricPoint[] = [
  ...generateMetricPoints('CPUUtilization', 'tf-prod-aurora-mysql', 'tf-prod-aurora-mysql-node-1', 60, 42.5, 15),
  ...generateMetricPoints('CPUUtilization', 'tf-prod-aurora-mysql', 'tf-prod-aurora-mysql-node-2', 60, 28.3, 10),
  ...generateMetricPoints('CPUUtilization', 'tf-prod-aurora-mysql', 'tf-prod-aurora-mysql-node-3', 60, 22.1, 8),
  ...generateMetricPoints('FreeableMemory', 'tf-prod-aurora-mysql', 'tf-prod-aurora-mysql-node-1', 60, 8192, 2048),
  ...generateMetricPoints('VolumeReadIOPS', 'tf-prod-aurora-mysql', 'tf-prod-aurora-mysql-node-1', 60, 1250, 400),
  ...generateMetricPoints('VolumeWriteIOPS', 'tf-prod-aurora-mysql', 'tf-prod-aurora-mysql-node-1', 60, 680, 200),
  ...generateMetricPoints('ActiveConnections', 'tf-prod-aurora-mysql', 'tf-prod-aurora-mysql-node-1', 60, 145, 40),
  ...generateMetricPoints('BufferCacheHitRatio', 'tf-prod-aurora-mysql', 'tf-prod-aurora-mysql-node-1', 60, 99.2, 0.8),
  ...generateMetricPoints('ReplicaLag', 'tf-prod-aurora-mysql', 'tf-prod-aurora-mysql-node-2', 60, 5.2, 3),
  ...generateMetricPoints('NetworkThroughput', 'tf-prod-aurora-mysql', 'tf-prod-aurora-mysql-node-1', 60, 12.5, 4),
  ...generateMetricPoints('CommitLatency', 'tf-prod-aurora-mysql', 'tf-prod-aurora-mysql-node-1', 60, 1.8, 0.6),
  ...generateMetricPoints('DMLLatency', 'tf-prod-aurora-mysql', 'tf-prod-aurora-mysql-node-1', 60, 3.2, 1.4),
  ...generateMetricPoints('ActiveTransactions', 'tf-prod-aurora-mysql', 'tf-prod-aurora-mysql-node-1', 60, 34, 12),
  ...generateMetricPoints('Deadlocks', 'tf-prod-aurora-mysql', 'tf-prod-aurora-mysql-node-1', 60, 0.2, 0.4),
  ...generateMetricPoints('VolumeUsedGB', 'tf-prod-aurora-mysql', 'tf-prod-aurora-mysql-node-1', 60, 245.7, 2),
];

const mockPGMetrics: AuroraMetricPoint[] = [
  ...generateMetricPoints('CPUUtilization', 'tf-prod-aurora-pg', 'tf-prod-aurora-pg-node-1', 60, 35.0, 12),
  ...generateMetricPoints('CPUUtilization', 'tf-prod-aurora-pg', 'tf-prod-aurora-pg-reader-1', 60, 18.5, 8),
  ...generateMetricPoints('FreeableMemory', 'tf-prod-aurora-pg', 'tf-prod-aurora-pg-node-1', 60, 6144, 1536),
  ...generateMetricPoints('VolumeReadIOPS', 'tf-prod-aurora-pg', 'tf-prod-aurora-pg-node-1', 60, 890, 300),
  ...generateMetricPoints('VolumeWriteIOPS', 'tf-prod-aurora-pg', 'tf-prod-aurora-pg-node-1', 60, 420, 150),
  ...generateMetricPoints('ActiveConnections', 'tf-prod-aurora-pg', 'tf-prod-aurora-pg-node-1', 60, 82, 25),
  ...generateMetricPoints('ACUUtilization', 'tf-prod-aurora-pg', 'tf-prod-aurora-pg-node-1', 60, 4.5, 2),
  ...generateMetricPoints('ACUUtilization', 'tf-prod-aurora-pg', 'tf-prod-aurora-pg-reader-1', 60, 2.8, 1.5),
  ...generateMetricPoints('ReplicaLag', 'tf-prod-aurora-pg', 'tf-prod-aurora-pg-reader-1', 60, 2.1, 1.5),
  ...generateMetricPoints('BufferCacheHitRatio', 'tf-prod-aurora-pg', 'tf-prod-aurora-pg-node-1', 60, 99.45, 0.5),
  ...generateMetricPoints('CommitLatency', 'tf-prod-aurora-pg', 'tf-prod-aurora-pg-node-1', 60, 1.5, 0.8),
  ...generateMetricPoints('NetworkThroughput', 'tf-prod-aurora-pg', 'tf-prod-aurora-pg-node-1', 60, 8.3, 3),
];

const mockTopologyMySQL: AuroraTopology = {
  clusterIdentifier: 'tf-prod-aurora-mysql',
  engineType: 'aurora-mysql',
  clusterStatus: 'available',
  writer: {
    id: 'inst-001',
    instanceIdentifier: 'tf-prod-aurora-mysql-node-1',
    instanceArn: 'arn:aws:rds:us-east-1:123456789012:db:tf-prod-aurora-mysql-node-1',
    instanceClass: 'db.r6g.2xlarge',
    role: 'writer',
    availabilityZone: 'us-east-1a',
    status: 'available',
    isServerlessV2: false,
    promotionTier: 1,
    engineVersion: '8.0.mysql_aurora.3.05.2',
    lastStatusSyncAt: now.toISOString(),
  },
  readers: [
    {
      id: 'inst-002',
      instanceIdentifier: 'tf-prod-aurora-mysql-node-2',
      instanceArn: 'arn:aws:rds:us-east-1:123456789012:db:tf-prod-aurora-mysql-node-2',
      instanceClass: 'db.r6g.2xlarge',
      role: 'reader',
      availabilityZone: 'us-east-1b',
      status: 'available',
      isServerlessV2: false,
      promotionTier: 2,
      engineVersion: '8.0.mysql_aurora.3.05.2',
      lastStatusSyncAt: now.toISOString(),
    },
    {
      id: 'inst-003',
      instanceIdentifier: 'tf-prod-aurora-mysql-node-3',
      instanceArn: 'arn:aws:rds:us-east-1:123456789012:db:tf-prod-aurora-mysql-node-3',
      instanceClass: 'db.r6g.xlarge',
      role: 'reader',
      availabilityZone: 'us-east-1c',
      status: 'available',
      isServerlessV2: false,
      promotionTier: 3,
      engineVersion: '8.0.mysql_aurora.3.05.2',
      lastStatusSyncAt: now.toISOString(),
    },
  ],
  endpoints: [
    { endpoint: 'tf-prod-aurora-mysql.cluster-abcdefghijkl.us-east-1.rds.amazonaws.com', type: 'writer' },
    { endpoint: 'tf-prod-aurora-mysql.cluster-ro-abcdefghijkl.us-east-1.rds.amazonaws.com', type: 'reader' },
  ],
  availabilityZones: ['us-east-1a', 'us-east-1b', 'us-east-1c'],
};

const mockTopologyPG: AuroraTopology = {
  clusterIdentifier: 'tf-prod-aurora-pg',
  engineType: 'aurora-postgresql',
  clusterStatus: 'available',
  writer: {
    id: 'inst-004',
    instanceIdentifier: 'tf-prod-aurora-pg-node-1',
    instanceArn: 'arn:aws:rds:us-east-1:123456789012:db:tf-prod-aurora-pg-node-1',
    instanceClass: 'db.serverless',
    role: 'writer',
    availabilityZone: 'us-east-1a',
    status: 'available',
    isServerlessV2: true,
    currentAcu: 4.5,
    promotionTier: 1,
    engineVersion: '16.4',
    lastStatusSyncAt: now.toISOString(),
  },
  readers: [
    {
      id: 'inst-005',
      instanceIdentifier: 'tf-prod-aurora-pg-reader-1',
      instanceArn: 'arn:aws:rds:us-east-1:123456789012:db:tf-prod-aurora-pg-reader-1',
      instanceClass: 'db.serverless',
      role: 'reader',
      availabilityZone: 'us-east-1b',
      status: 'available',
      isServerlessV2: true,
      currentAcu: 2.8,
      promotionTier: 2,
      engineVersion: '16.4',
      lastStatusSyncAt: now.toISOString(),
    },
  ],
  endpoints: [
    { endpoint: 'tf-prod-aurora-pg.cluster-abcdefghijkl.us-east-1.rds.amazonaws.com', type: 'writer' },
    { endpoint: 'tf-prod-aurora-pg.cluster-ro-abcdefghijkl.us-east-1.rds.amazonaws.com', type: 'reader' },
  ],
  availabilityZones: ['us-east-1a', 'us-east-1b'],
};

const mockPerformanceInsights: AuroraPerformanceInsights = {
  totalLoad: 12.8,
  topSQL: [
    { sqlDigest: '0xA1B2C3D4', sqlText: 'SELECT u.id, u.name, u.email FROM users u WHERE u.status = ? AND u.created_at > ?', waitEvent: 'CPU', loadAas: 3.42, callsPerSecond: 45.2, avgLatencyMs: 12.5, rowsExamined: 8500, rowsSent: 120 },
    { sqlDigest: '0xE5F6A7B8', sqlText: 'UPDATE orders SET status = ?, updated_at = NOW() WHERE id = ?', waitEvent: 'Lock', loadAas: 2.15, callsPerSecond: 28.7, avgLatencyMs: 8.3, rowsExamined: 1, rowsSent: 0 },
    { sqlDigest: '0xC9D0E1F2', sqlText: 'SELECT COUNT(*) FROM sessions WHERE user_id = ? AND expires_at > NOW()', waitEvent: 'IO', loadAas: 1.88, callsPerSecond: 62.1, avgLatencyMs: 4.2, rowsExamined: 3200, rowsSent: 1 },
    { sqlDigest: '0x3A4B5C6D', sqlText: 'INSERT INTO audit_log (action, resource, user_id, timestamp) VALUES (?, ?, ?, ?)', waitEvent: 'AuroraStorage', loadAas: 1.52, callsPerSecond: 120.5, avgLatencyMs: 2.1, rowsExamined: 0, rowsSent: 0 },
    { sqlDigest: '0x7E8F9A0B', sqlText: 'SELECT p.*, c.name AS category_name FROM products p JOIN categories c ON p.category_id = c.id WHERE c.id IN (?)', waitEvent: 'CPU', loadAas: 1.28, callsPerSecond: 15.8, avgLatencyMs: 22.7, rowsExamined: 15000, rowsSent: 450 },
    { sqlDigest: '0x1C2D3E4F', sqlText: 'DELETE FROM notifications WHERE read_at < DATE_SUB(NOW(), INTERVAL 30 DAY) LIMIT 1000', waitEvent: 'IO', loadAas: 0.95, callsPerSecond: 0.1, avgLatencyMs: 145.2, rowsExamined: 1000, rowsSent: 0 },
    { sqlDigest: '0x5A6B7C8D', sqlText: 'SELECT r.*, u.name AS reviewer FROM reviews r JOIN users u ON r.user_id = u.id WHERE r.product_id = ? ORDER BY r.created_at DESC LIMIT 20', waitEvent: 'CPU', loadAas: 0.72, callsPerSecond: 8.3, avgLatencyMs: 18.9, rowsExamined: 4200, rowsSent: 20 },
    { sqlDigest: '0x9E0F1A2B', sqlText: 'COMMIT', waitEvent: 'Latch', loadAas: 0.58, callsPerSecond: 95.4, avgLatencyMs: 0.6, rowsExamined: 0, rowsSent: 0 },
  ],
  waitEvents: [
    { waitEvent: 'CPU', waitEventType: 'CPU', totalLoad: 5.42, pct: 42.3, isAuroraStorage: false },
    { waitEvent: 'io/file/changelog/write', waitEventType: 'IO', totalLoad: 2.88, pct: 22.5, isAuroraStorage: true },
    { waitEvent: 'wait/synch/mutex/innodb/lock_mutex', waitEventType: 'Lock', totalLoad: 2.15, pct: 16.8, isAuroraStorage: false },
    { waitEvent: 'io/aurora/redolog', waitEventType: 'IO', totalLoad: 1.52, pct: 11.9, isAuroraStorage: true },
    { waitEvent: 'wait/synch/rwlock/innodb/dict_sys', waitEventType: 'Latch', totalLoad: 0.58, pct: 4.5, isAuroraStorage: false },
    { waitEvent: 'wait/io/table/sql/handler', waitEventType: 'IO', totalLoad: 0.25, pct: 2.0, isAuroraStorage: false },
  ],
};

const mockServerlessStatus: AuroraServerlessStatus = {
  instances: [
    { instanceIdentifier: 'tf-prod-aurora-pg-node-1', currentAcu: 4.5, minAcu: 0.5, maxAcu: 16, utilizationPct: 28.1 },
    { instanceIdentifier: 'tf-prod-aurora-pg-reader-1', currentAcu: 2.8, minAcu: 0.5, maxAcu: 16, utilizationPct: 17.5 },
  ],
  scalingEvents: [
    { timestamp: new Date(now.getTime() - 1200000).toISOString(), instanceIdentifier: 'tf-prod-aurora-pg-node-1', previousAcu: 4.0, newAcu: 4.5, direction: 'up' },
    { timestamp: new Date(now.getTime() - 3600000).toISOString(), instanceIdentifier: 'tf-prod-aurora-pg-node-1', previousAcu: 5.0, newAcu: 4.0, direction: 'down' },
    { timestamp: new Date(now.getTime() - 7200000).toISOString(), instanceIdentifier: 'tf-prod-aurora-pg-reader-1', previousAcu: 2.0, newAcu: 2.8, direction: 'up' },
    { timestamp: new Date(now.getTime() - 10800000).toISOString(), instanceIdentifier: 'tf-prod-aurora-pg-node-1', previousAcu: 3.5, newAcu: 5.0, direction: 'up' },
    { timestamp: new Date(now.getTime() - 14400000).toISOString(), instanceIdentifier: 'tf-prod-aurora-pg-reader-1', previousAcu: 3.0, newAcu: 2.0, direction: 'down' },
    { timestamp: new Date(now.getTime() - 18000000).toISOString(), instanceIdentifier: 'tf-prod-aurora-pg-node-1', previousAcu: 2.5, newAcu: 3.5, direction: 'up' },
  ],
  estimatedAcuHours: 38.7,
};

const mockGlobalDatabase: AuroraGlobalDatabase = {
  globalClusterArn: 'arn:aws:rds::123456789012:global-cluster:tf-global-aurora',
  globalClusterIdentifier: 'tf-global-aurora',
  primaryRegion: 'us-east-1',
  secondaryClusters: [
    { clusterId: 'aurora-cluster-003-eu', region: 'eu-west-1', status: 'available', replicationLagMs: 45 },
    { clusterId: 'aurora-cluster-003-ap', region: 'ap-southeast-3', status: 'available', replicationLagMs: 82 },
  ],
  replicationStatus: 'healthy',
  rpoLagSeconds: 3,
  failoverHistory: [
    { timestamp: '2025-09-15T08:30:00Z', previousPrimary: 'us-west-2', newPrimary: 'us-east-1', type: 'planned' },
    { timestamp: '2025-11-01T14:20:00Z', previousPrimary: 'us-east-1', newPrimary: 'eu-west-1', type: 'planned' },
  ],
};

const mockFeatures: AuroraFeatures = {
  parallelQuery: {
    enabled: true,
    attempted: 12580,
    executed: 11842,
    hitRatio: 94.1,
  },
  backtrack: {
    enabled: true,
    windowSeconds: 86400,
    changeRecordsStored: 2450000,
    windowAlert: false,
  },
  queryPlanManagement: {
    captureMode: 'auto',
    enforcementMode: 'enforce',
    approvedPlans: 142,
    rejectedPlans: 8,
  },
  clone: null,
};

const mockEvents: AuroraEventListResult = {
  events: [
    { timestamp: new Date(now.getTime() - 300000).toISOString(), clusterIdentifier: 'tf-prod-aurora-mysql', eventType: 'topology_change', eventData: 'Reader instance tf-prod-aurora-mysql-node-3 promoted to tier 2', severity: 'info' },
    { timestamp: new Date(now.getTime() - 1800000).toISOString(), clusterIdentifier: 'tf-prod-aurora-mysql', eventType: 'scaling', eventData: 'Writer instance scaled from db.r6g.xlarge to db.r6g.2xlarge', severity: 'info' },
    { timestamp: new Date(now.getTime() - 3600000).toISOString(), clusterIdentifier: 'tf-prod-aurora-pg', eventType: 'scaling', eventData: 'ACU scaled up from 3.5 to 4.5 on tf-prod-aurora-pg-node-1', severity: 'info' },
    { timestamp: new Date(now.getTime() - 7200000).toISOString(), clusterIdentifier: 'tf-prod-aurora-mysql', eventType: 'failover', eventData: 'Automatic failover from tf-prod-aurora-mysql-node-1 to tf-prod-aurora-mysql-node-2 initiated', severity: 'warning' },
    { timestamp: new Date(now.getTime() - 14400_000).toISOString(), clusterIdentifier: 'tf-prod-aurora-pg', eventType: 'backtrack_alert', eventData: 'Global replication lag exceeded threshold (>100ms) for ap-southeast-3', severity: 'warning' },
    { timestamp: new Date(dayAgo.getTime()).toISOString(), clusterIdentifier: 'tf-prod-aurora-mysql', eventType: 'topology_change', eventData: 'New reader instance tf-prod-aurora-mysql-node-3 added', severity: 'info' },
    { timestamp: new Date(dayAgo.getTime() + 3600000).toISOString(), clusterIdentifier: 'tf-staging-aurora-mysql', eventType: 'topology_change', eventData: 'Cluster modification in progress: engine version upgrade', severity: 'warning' },
    { timestamp: new Date(dayAgo.getTime() - 3600000).toISOString(), clusterIdentifier: 'tf-prod-aurora-mysql', eventType: 'scaling', eventData: 'Reader instance tf-prod-aurora-mysql-node-2 CPU spike detected, load balancer rebalanced', severity: 'info' },
  ],
  total: 8,
};

const mockOverviewStats: AwsRdsAuroraOverviewStats = {
  totalInstances: 6,
  healthyInstances: 5,
  warningInstances: 1,
  criticalInstances: 0,
};

// ── Endpoint Constants ──────────────────────────────────────────────────────────

export const DB_AURORA_ENDPOINTS = {
  health: `${BASE}/health`,
  overview: `${BASE}/overview`,
  clusters: `${BASE}/clusters`,
  cluster: (id: string) => `${BASE}/clusters/${id}`,
  topology: (id: string) => `${BASE}/clusters/${id}/topology`,
  metrics: (id: string) => `${BASE}/clusters/${id}/metrics`,
  performanceInsights: (id: string) => `${BASE}/clusters/${id}/performance-insights`,
  serverless: (id: string) => `${BASE}/clusters/${id}/serverless`,
  globalDatabase: (id: string) => `${BASE}/clusters/${id}/global-database`,
  features: (id: string) => `${BASE}/clusters/${id}/features`,
  events: (id: string) => `${BASE}/clusters/${id}/events`,
  backtrack: (id: string) => `${BASE}/clusters/${id}/backtrack`,
  failover: (id: string) => `${BASE}/clusters/${id}/failover`,
  topologySync: (id: string) => `${BASE}/clusters/${id}/topology/sync`,
  register: `${BASE}/clusters/register`,
  deregister: (id: string) => `${BASE}/clusters/${id}/deregister`,
};

// ── API Functions ───────────────────────────────────────────────────────────────

export const dbMonitoringAwsRdsAuroraApi = {
  // 1. Health check
  getHealth: async (): Promise<{ status: string; uptime: number }> => {
    if (config.useMock) return { status: 'ok', uptime: 86400 };
    const res = await iamClient.get<any>(DB_AURORA_ENDPOINTS.health);
    return res.data ?? res;
  },

  // 2. Overview stats
  getOverview: async (): Promise<AwsRdsAuroraOverviewStats> => {
    if (config.useMock) return mockOverviewStats;
    const res = await iamClient.get<any>(DB_AURORA_ENDPOINTS.overview);
    return res.data ?? res;
  },

  // 3. List clusters
  listClusters: async (params?: { page?: number; limit?: number; engineType?: string; status?: string }): Promise<AuroraClusterListResult> => {
    if (config.useMock) {
      let filtered = [...mockClusters];
      if (params?.engineType) filtered = filtered.filter((c) => c.engineType === params.engineType);
      if (params?.status) filtered = filtered.filter((c) => c.clusterStatus === params.status);
      const page = params?.page ?? 1;
      const limit = params?.limit ?? 20;
      const start = (page - 1) * limit;
      return {
        clusters: filtered.slice(start, start + limit),
        total: filtered.length,
        page,
        limit,
        totalPages: Math.ceil(filtered.length / limit),
      };
    }
    const res = await iamClient.get<any>(DB_AURORA_ENDPOINTS.clusters, { params });
    return res.data ?? res;
  },

  // 4. Get cluster
  getCluster: async (id: string): Promise<AuroraCluster> => {
    if (config.useMock) return mockClusters.find((c) => c.id === id) ?? mockClusters[0];
    const res = await iamClient.get<any>(DB_AURORA_ENDPOINTS.cluster(id));
    return res.data ?? res;
  },

  // 5. Register cluster
  registerCluster: async (payload: { clusterIdentifier: string; region: string; engineType: string; organizationId: string }): Promise<{ id: string }> => {
    if (config.useMock) return { id: 'aurora-cluster-new-' + Date.now() };
    const res = await iamClient.post<any>(DB_AURORA_ENDPOINTS.register, payload);
    return res.data ?? res;
  },

  // 6. Deregister cluster
  deregisterCluster: async (id: string): Promise<void> => {
    if (config.useMock) return;
    await iamClient.post<any>(DB_AURORA_ENDPOINTS.deregister(id));
  },

  // 7. Get topology
  getTopology: async (id: string): Promise<AuroraTopology> => {
    if (config.useMock) {
      if (id === 'aurora-cluster-002') return mockTopologyPG;
      return mockTopologyMySQL;
    }
    const res = await iamClient.get<any>(DB_AURORA_ENDPOINTS.topology(id));
    return res.data ?? res;
  },

  // 8. Get metrics
  getMetrics: async (id: string, params?: { metricName?: string; instanceIdentifier?: string; from?: string; to?: string }): Promise<AuroraMetricPoint[]> => {
    if (config.useMock) {
      const cluster = mockClusters.find((c) => c.id === id);
      let metrics = cluster?.engineType === 'aurora-postgresql' ? mockPGMetrics : mockMySQLMetrics;
      if (params?.metricName) metrics = metrics.filter((m) => m.metricName === params.metricName);
      if (params?.instanceIdentifier) metrics = metrics.filter((m) => m.instanceIdentifier === params.instanceIdentifier);
      return metrics;
    }
    const res = await iamClient.get<any>(DB_AURORA_ENDPOINTS.metrics(id), { params });
    return res.data ?? res;
  },

  // 9. Get performance insights
  getPerformanceInsights: async (id: string): Promise<AuroraPerformanceInsights> => {
    if (config.useMock) return mockPerformanceInsights;
    const res = await iamClient.get<any>(DB_AURORA_ENDPOINTS.performanceInsights(id));
    return res.data ?? res;
  },

  // 10. Get serverless status
  getServerlessStatus: async (id: string): Promise<AuroraServerlessStatus> => {
    if (config.useMock) return mockServerlessStatus;
    const res = await iamClient.get<any>(DB_AURORA_ENDPOINTS.serverless(id));
    return res.data ?? res;
  },

  // 11. Get global database
  getGlobalDatabase: async (id: string): Promise<AuroraGlobalDatabase> => {
    if (config.useMock) return mockGlobalDatabase;
    const res = await iamClient.get<any>(DB_AURORA_ENDPOINTS.globalDatabase(id));
    return res.data ?? res;
  },

  // 12. Get features
  getFeatures: async (id: string): Promise<AuroraFeatures> => {
    if (config.useMock) return mockFeatures;
    const res = await iamClient.get<any>(DB_AURORA_ENDPOINTS.features(id));
    return res.data ?? res;
  },

  // 13. Get events
  getEvents: async (id: string, params?: { from?: string; to?: string; severity?: string }): Promise<AuroraEventListResult> => {
    if (config.useMock) {
      let events = [...mockEvents.events];
      if (params?.severity) events = events.filter((e) => e.severity === params.severity);
      return { events, total: events.length };
    }
    const res = await iamClient.get<any>(DB_AURORA_ENDPOINTS.events(id), { params });
    return res.data ?? res;
  },

  // 14. Trigger backtrack
  triggerBacktrack: async (id: string, payload: { targetTimestamp: string; force?: boolean }): Promise<{ status: string; message: string }> => {
    if (config.useMock) return { status: 'triggered', message: `Backtrack to ${payload.targetTimestamp} initiated` };
    const res = await iamClient.post<any>(DB_AURORA_ENDPOINTS.backtrack(id), payload);
    return res.data ?? res;
  },

  // 15. Trigger failover
  triggerFailover: async (id: string, payload: { targetInstanceIdentifier: string; type: 'planned' | 'unplanned' }): Promise<{ status: string; message: string }> => {
    if (config.useMock) return { status: 'triggered', message: `Failover to ${payload.targetInstanceIdentifier} initiated` };
    const res = await iamClient.post<any>(DB_AURORA_ENDPOINTS.failover(id), payload);
    return res.data ?? res;
  },

  // 16. Sync topology
  syncTopology: async (id: string): Promise<{ status: string; message: string }> => {
    if (config.useMock) return { status: 'synced', message: 'Topology sync completed' };
    const res = await iamClient.post<any>(DB_AURORA_ENDPOINTS.topologySync(id));
    return res.data ?? res;
  },
};
