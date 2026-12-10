import config from '@/config';
import { iamClient } from './iam';
import type {
  AtlasConnection,
  AtlasCluster,
  AtlasMetricsResponse,
  AtlasSlowQuery,
  AtlasAlert,
  AtlasBackupSnapshot,
  AtlasOverviewStats,
  AtlasConnectionListResult,
  AtlasClusterListResult,
  CreateAtlasConnectionRequest,
  UpdateAtlasConnectionRequest,
  AtlasMetricsRequest,
  AtlasSlowQueryParams,
} from '@/types/db-monitoring-mongodb-atlas';

// ---------------------------------------------------------------------------
// Endpoints
// ---------------------------------------------------------------------------

export const DB_MONGODB_ATLAS_ENDPOINTS = {
  HEALTH: '/db-monitoring/mongodb-atlas/health',
  OVERVIEW: '/db-monitoring/mongodb-atlas/overview',
  SUMMARY: '/db-monitoring/mongodb-atlas/summary',
  LIST_CONNECTIONS: '/db-monitoring/mongodb-atlas/connections',
  GET_CONNECTION: (id: string) => `/db-monitoring/mongodb-atlas/connections/${id}`,
  CREATE_CONNECTION: '/db-monitoring/mongodb-atlas/connections',
  UPDATE_CONNECTION: (id: string) => `/db-monitoring/mongodb-atlas/connections/${id}`,
  DELETE_CONNECTION: (id: string) => `/db-monitoring/mongodb-atlas/connections/${id}`,
  TEST_CONNECTION: (id: string) => `/db-monitoring/mongodb-atlas/connections/${id}/test`,
  SYNC_CLUSTERS: (id: string) => `/db-monitoring/mongodb-atlas/connections/${id}/sync-clusters`,
  GET_CLUSTERS: (id: string) => `/db-monitoring/mongodb-atlas/connections/${id}/clusters`,
  GET_METRICS: (connectionId: string, clusterName: string) =>
    `/db-monitoring/mongodb-atlas/connections/${connectionId}/clusters/${clusterName}/metrics`,
  GET_SLOW_QUERIES: (connectionId: string, clusterName: string) =>
    `/db-monitoring/mongodb-atlas/connections/${connectionId}/clusters/${clusterName}/slow-queries`,
  GET_ALERTS: (id: string) => `/db-monitoring/mongodb-atlas/connections/${id}/alerts`,
  GET_SNAPSHOTS: (connectionId: string, clusterName: string) =>
    `/db-monitoring/mongodb-atlas/connections/${connectionId}/clusters/${clusterName}/snapshots`,
};

// ---------------------------------------------------------------------------
// Mock Data
// ---------------------------------------------------------------------------

const NOW = new Date().toISOString();
const HOUR_AGO = new Date(Date.now() - 3600000).toISOString();
const DAY_AGO = new Date(Date.now() - 86400000).toISOString();
const WEEK_AGO = new Date(Date.now() - 604800000).toISOString();

const mockConnections: AtlasConnection[] = [
  {
    id: 'atlas-conn-prod-001',
    organizationId: 'a0000000-0000-0000-0000-000000000001',
    workspaceId: 'ws-00000000-0000-0000-0000-000000000001',
    name: 'Production Atlas',
    atlasGroupId: 'atlas-group-prod-662a1f',
    atlasOrgId: 'atlas-org-598b3e',
    publicKey: 'zmqyrwil',
    status: 'active',
    lastSyncAt: NOW,
    collectionInterval: 60,
    clusterCount: 2,
    createdAt: '2025-06-15T08:30:00.000Z',
    updatedAt: NOW,
  },
  {
    id: 'atlas-conn-staging-002',
    organizationId: 'a0000000-0000-0000-0000-000000000001',
    workspaceId: 'ws-00000000-0000-0000-0000-000000000001',
    name: 'Staging Atlas',
    atlasGroupId: 'atlas-group-staging-773b2g',
    atlasOrgId: 'atlas-org-598b3e',
    publicKey: 'kxpsnujm',
    status: 'active',
    lastSyncAt: new Date(Date.now() - 300000).toISOString(),
    collectionInterval: 120,
    clusterCount: 2,
    createdAt: '2025-07-20T14:00:00.000Z',
    updatedAt: new Date(Date.now() - 300000).toISOString(),
  },
  {
    id: 'atlas-conn-dev-003',
    organizationId: 'a0000000-0000-0000-0000-000000000001',
    workspaceId: 'ws-00000000-0000-0000-0000-000000000002',
    name: 'Development Atlas',
    atlasGroupId: 'atlas-group-dev-884c3h',
    atlasOrgId: 'atlas-org-598b3e',
    publicKey: 'abtcorhn',
    status: 'disabled',
    lastSyncAt: WEEK_AGO,
    lastError: 'API key expired',
    collectionInterval: 300,
    clusterCount: 1,
    createdAt: '2025-09-01T10:00:00.000Z',
    updatedAt: WEEK_AGO,
  },
];

const mockClusters: Record<string, AtlasCluster[]> = {
  'atlas-conn-prod-001': [
    {
      id: 'cluster-prod-001',
      connectionId: 'atlas-conn-prod-001',
      organizationId: 'a0000000-0000-0000-0000-000000000001',
      workspaceId: 'ws-00000000-0000-0000-0000-000000000001',
      clusterName: 'prod-cluster-main',
      clusterType: 'REPLICASET',
      mongodbVersion: '7.0.14',
      stateName: 'IDLE',
      providerName: 'AWS',
      instanceSizeName: 'M40',
      regionName: 'us-east-1',
      diskSizeGb: 100,
      backupEnabled: true,
      pitEnabled: true,
      autoScalingCompute: { enabled: true, scaleDownEnabled: true, minInstanceSize: 'M30', maxInstanceSize: 'M60' },
      autoScalingDisk: { enabled: true },
      connectionStringSrv: 'mongodb+srv://prod-cluster-main.xxxxx.mongodb.net',
      lastSyncAt: NOW,
      createdAt: '2025-06-15T09:00:00.000Z',
      updatedAt: NOW,
    },
    {
      id: 'cluster-prod-002',
      connectionId: 'atlas-conn-prod-001',
      organizationId: 'a0000000-0000-0000-0000-000000000001',
      workspaceId: 'ws-00000000-0000-0000-0000-000000000001',
      clusterName: 'prod-analytics-shard',
      clusterType: 'SHARDED',
      mongodbVersion: '7.0.14',
      stateName: 'IDLE',
      providerName: 'AWS',
      instanceSizeName: 'M50',
      regionName: 'us-east-1',
      diskSizeGb: 500,
      backupEnabled: true,
      pitEnabled: false,
      autoScalingCompute: { enabled: true, scaleDownEnabled: false, minInstanceSize: 'M50', maxInstanceSize: 'M80' },
      autoScalingDisk: { enabled: true },
      connectionStringSrv: 'mongodb+srv://prod-analytics-shard.xxxxx.mongodb.net',
      lastSyncAt: NOW,
      createdAt: '2025-08-10T12:00:00.000Z',
      updatedAt: NOW,
    },
  ],
  'atlas-conn-staging-002': [
    {
      id: 'cluster-staging-001',
      connectionId: 'atlas-conn-staging-002',
      organizationId: 'a0000000-0000-0000-0000-000000000001',
      workspaceId: 'ws-00000000-0000-0000-0000-000000000001',
      clusterName: 'staging-cluster-01',
      clusterType: 'REPLICASET',
      mongodbVersion: '7.0.14',
      stateName: 'IDLE',
      providerName: 'AWS',
      instanceSizeName: 'M20',
      regionName: 'eu-west-1',
      diskSizeGb: 20,
      backupEnabled: true,
      pitEnabled: true,
      connectionStringSrv: 'mongodb+srv://staging-cluster-01.xxxxx.mongodb.net',
      lastSyncAt: new Date(Date.now() - 300000).toISOString(),
      createdAt: '2025-07-20T15:00:00.000Z',
      updatedAt: new Date(Date.now() - 300000).toISOString(),
    },
    {
      id: 'cluster-staging-002',
      connectionId: 'atlas-conn-staging-002',
      organizationId: 'a0000000-0000-0000-0000-000000000001',
      workspaceId: 'ws-00000000-0000-0000-0000-000000000001',
      clusterName: 'staging-test-cluster',
      clusterType: 'REPLICASET',
      mongodbVersion: '8.0.4',
      stateName: 'CREATING',
      providerName: 'GCP',
      instanceSizeName: 'M10',
      regionName: 'europe-west1',
      diskSizeGb: 10,
      backupEnabled: false,
      pitEnabled: false,
      lastSyncAt: new Date(Date.now() - 300000).toISOString(),
      createdAt: '2025-11-05T09:00:00.000Z',
      updatedAt: new Date(Date.now() - 300000).toISOString(),
    },
  ],
  'atlas-conn-dev-003': [
    {
      id: 'cluster-dev-001',
      connectionId: 'atlas-conn-dev-003',
      organizationId: 'a0000000-0000-0000-0000-000000000001',
      workspaceId: 'ws-00000000-0000-0000-0000-000000000002',
      clusterName: 'dev-sandbox',
      clusterType: 'REPLICASET',
      mongodbVersion: '7.0.12',
      stateName: 'IDLE',
      providerName: 'AWS',
      instanceSizeName: 'M0',
      regionName: 'ap-southeast-3',
      backupEnabled: false,
      pitEnabled: false,
      connectionStringSrv: 'mongodb+srv://dev-sandbox.xxxxx.mongodb.net',
      lastSyncAt: WEEK_AGO,
      createdAt: '2025-09-01T11:00:00.000Z',
      updatedAt: WEEK_AGO,
    },
  ],
};

function generateAtlasMetrics(metricNames: string[], points = 60): AtlasMetricsResponse {
  const now = Date.now();
  return {
    measurements: metricNames.map((name) => ({
      name,
      units: name.includes('percent') || name.includes('ratio') ? 'PERCENT' : name.includes('bytes') ? 'BYTES' : name.includes('millis') ? 'MILLISECONDS' : 'SCALAR',
      dataPoints: Array.from({ length: points }, (_, i) => {
        const ts = new Date(now - (points - i) * 60000);
        const base = Math.random() * 100;
        return {
          timestamp: ts.toISOString(),
          measurementName: name,
          avgValue: base,
          minValue: base * 0.3,
          maxValue: base * 1.8,
          count: Math.floor(Math.random() * 20) + 1,
          units: name.includes('percent') || name.includes('ratio') ? 'PERCENT' : name.includes('bytes') ? 'BYTES' : name.includes('millis') ? 'MILLISECONDS' : 'SCALAR',
        };
      }),
    })),
  };
}

const mockSlowQueries: AtlasSlowQuery[] = [
  { id: 'sq-001', timestamp: HOUR_AGO, namespace: 'app_db.orders', operation: 'find', fingerprint: '{ status: ?, created_at: { $gt: ? } }', executionTimeMs: 2450, docsExamined: 125000, docsReturned: 45, keysExamined: 250, planSummary: 'IXSCAN { status: 1 }', clientHost: '10.0.1.15:37012', targetingRatio: 2777.8 },
  { id: 'sq-002', timestamp: HOUR_AGO, namespace: 'app_db.users', operation: 'aggregate', fingerprint: '[{ $match: { region: ? } }, { $group: { _id: $country, count: { $sum: 1 } } }]', executionTimeMs: 1890, docsExamined: 85000, docsReturned: 12, keysExamined: 500, planSummary: 'COLLSCAN', clientHost: '10.0.1.22:37012' },
  { id: 'sq-003', timestamp: HOUR_AGO, namespace: 'analytics.events', operation: 'find', fingerprint: '{ event_type: ?, ts: { $gt: ? } }', executionTimeMs: 1650, docsExamined: 500000, docsReturned: 1200, keysExamined: 5000, planSummary: 'IXSCAN { event_type: 1, ts: -1 }', clientHost: '10.0.2.10:37012', targetingRatio: 416.7 },
  { id: 'sq-004', timestamp: DAY_AGO, namespace: 'app_db.sessions', operation: 'update', fingerprint: '{ _id: ? }, { $set: { last_active: ?, data: ? } }', executionTimeMs: 980, docsExamined: 1, docsReturned: 1, keysExamined: 1, planSummary: 'IDHACK', clientHost: '10.0.1.15:37012' },
  { id: 'sq-005', timestamp: DAY_AGO, namespace: 'app_db.products', operation: 'find', fingerprint: '{ category: ?, price: { $gt: ?, $lt: ? } }', executionTimeMs: 1420, docsExamined: 75000, docsReturned: 320, keysExamined: 800, planSummary: 'IXSCAN { category: 1 }', clientHost: '10.0.1.18:37012', targetingRatio: 234.4 },
  { id: 'sq-006', timestamp: DAY_AGO, namespace: 'analytics.metrics', operation: 'aggregate', fingerprint: '[{ $match: { metric_name: ? } }, { $group: { _id: $labels.region, avg: { $avg: $value } } }]', executionTimeMs: 3200, docsExamined: 2000000, docsReturned: 8, keysExamined: 15000, planSummary: 'COLLSCAN', clientHost: '10.0.2.10:37012', targetingRatio: 250000 },
  { id: 'sq-007', timestamp: DAY_AGO, namespace: 'app_db.transactions', operation: 'findAndModify', fingerprint: '{ user_id: ?, status: ? }, { $set: { status: ? } }', executionTimeMs: 760, docsExamined: 500, docsReturned: 1, keysExamined: 500, planSummary: 'IXSCAN { user_id: 1, status: 1 }', clientHost: '10.0.1.20:37012' },
  { id: 'sq-008', timestamp: HOUR_AGO, namespace: 'app_db.notifications', operation: 'find', fingerprint: '{ user_id: ?, read: false }, sort: { created_at: -1 }', executionTimeMs: 540, docsExamined: 12000, docsReturned: 25, keysExamined: 12000, planSummary: 'IXSCAN { user_id: 1 } SORT { created_at: -1 }', clientHost: '10.0.1.25:37012', targetingRatio: 480 },
  { id: 'sq-009', timestamp: HOUR_AGO, namespace: 'app_db.audit_logs', operation: 'find', fingerprint: '{ action: ?, timestamp: { $gte: ?, $lte: ? } }', executionTimeMs: 2100, docsExamined: 350000, docsReturned: 50, keysExamined: 2000, planSummary: 'IXSCAN { action: 1 }', clientHost: '10.0.3.5:37012', targetingRatio: 7000 },
  { id: 'sq-010', timestamp: HOUR_AGO, namespace: 'app_db.inventories', operation: 'update', fingerprint: '{ sku: ? }, { $inc: { stock: ? }, $set: { updated_at: ? } }', executionTimeMs: 320, docsExamined: 1, docsReturned: 1, keysExamined: 1, planSummary: 'IXSCAN { sku: 1 }', clientHost: '10.0.1.30:37012' },
  { id: 'sq-011', timestamp: DAY_AGO, namespace: 'analytics.pageviews', operation: 'aggregate', fingerprint: '[{ $match: { date: ? } }, { $group: { _id: $page, views: { $sum: 1 } } }, { $sort: { views: -1 } }, { $limit: 100 }]', executionTimeMs: 4500, docsExamined: 5000000, docsReturned: 100, keysExamined: 0, planSummary: 'COLLSCAN', clientHost: '10.0.2.10:37012', targetingRatio: 50000 },
  { id: 'sq-012', timestamp: HOUR_AGO, namespace: 'app_db.coupons', operation: 'find', fingerprint: '{ code: ?, active: true, expires_at: { $gt: ? } }', executionTimeMs: 180, docsExamined: 50, docsReturned: 1, keysExamined: 50, planSummary: 'IXSCAN { code: 1 }', clientHost: '10.0.1.15:37012' },
  { id: 'sq-013', timestamp: DAY_AGO, namespace: 'app_db.reviews', operation: 'find', fingerprint: '{ product_id: ?, rating: { $gte: ? } }, sort: { helpful_count: -1 }', executionTimeMs: 890, docsExamined: 25000, docsReturned: 50, keysExamined: 25000, planSummary: 'IXSCAN { product_id: 1 }', clientHost: '10.0.1.22:37012', targetingRatio: 500 },
  { id: 'sq-014', timestamp: HOUR_AGO, namespace: 'app_db.shipments', operation: 'aggregate', fingerprint: '[{ $match: { status: ?, region: ? } }, { $group: { _id: $carrier, count: { $sum: 1 } } }]', executionTimeMs: 1100, docsExamined: 100000, docsReturned: 5, keysExamined: 3000, planSummary: 'IXSCAN { status: 1, region: 1 }', clientHost: '10.0.1.18:37012' },
  { id: 'sq-015', timestamp: DAY_AGO, namespace: 'app_db.carts', operation: 'find', fingerprint: '{ user_id: ?, status: "active" }', executionTimeMs: 250, docsExamined: 100, docsReturned: 1, keysExamined: 100, planSummary: 'IXSCAN { user_id: 1, status: 1 }', clientHost: '10.0.1.25:37012' },
  { id: 'sq-016', timestamp: HOUR_AGO, namespace: 'analytics.conversions', operation: 'aggregate', fingerprint: '[{ $match: { date: { $gte: ?, $lte: ? } } }, { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$date" } }, total: { $sum: $amount } } }]', executionTimeMs: 2800, docsExamined: 1500000, docsReturned: 30, keysExamined: 0, planSummary: 'COLLSCAN', clientHost: '10.0.2.10:37012', targetingRatio: 50000 },
  { id: 'sq-017', timestamp: HOUR_AGO, namespace: 'app_db.wishlists', operation: 'find', fingerprint: '{ user_id: ? }, sort: { added_at: -1 }, limit: 20', executionTimeMs: 150, docsExamined: 120, docsReturned: 20, keysExamined: 120, planSummary: 'IXSCAN { user_id: 1 }', clientHost: '10.0.1.15:37012' },
  { id: 'sq-018', timestamp: DAY_AGO, namespace: 'app_db.payments', operation: 'find', fingerprint: '{ order_id: ?, status: ? }', executionTimeMs: 95, docsExamined: 1, docsReturned: 1, keysExamined: 1, planSummary: 'IXSCAN { order_id: 1, status: 1 }', clientHost: '10.0.1.20:37012' },
  { id: 'sq-019', timestamp: HOUR_AGO, namespace: 'app_db.addresses', operation: 'find', fingerprint: '{ user_id: ?, country: ? }', executionTimeMs: 75, docsExamined: 5, docsReturned: 2, keysExamined: 5, planSummary: 'IXSCAN { user_id: 1 }', clientHost: '10.0.1.25:37012' },
  { id: 'sq-020', timestamp: DAY_AGO, namespace: 'analytics.error_logs', operation: 'aggregate', fingerprint: '[{ $match: { level: "error", timestamp: { $gte: ? } } }, { $group: { _id: $service, count: { $sum: 1 } } }, { $sort: { count: -1 } }]', executionTimeMs: 1750, docsExamined: 800000, docsReturned: 15, keysExamined: 5000, planSummary: 'IXSCAN { level: 1, timestamp: -1 }', clientHost: '10.0.3.5:37012' },
];

const mockAlerts: AtlasAlert[] = [
  { id: 'alert-001', alertConfigId: 'cfg-001', eventTypeName: 'OUTSIDE_METRIC_THRESHOLD', status: 'OPEN', severity: 'critical', metricName: 'system.memory.utilization', currentValue: 92.5, threshold: 90, created: HOUR_AGO, clusterName: 'prod-cluster-main', hostnameAndPort: 'prod-cluster-main-shard-00-00.xxxxx.mongodb.net:27017' },
  { id: 'alert-002', alertConfigId: 'cfg-002', eventTypeName: 'OUTSIDE_METRIC_THRESHOLD', status: 'OPEN', severity: 'critical', metricName: 'system.disk.io_utilization', currentValue: 98.2, threshold: 95, created: new Date(Date.now() - 7200000).toISOString(), clusterName: 'prod-analytics-shard', hostnameAndPort: 'prod-analytics-shard-shard-00-00.xxxxx.mongodb.net:27017' },
  { id: 'alert-003', alertConfigId: 'cfg-003', eventTypeName: 'OUTSIDE_METRIC_THRESHOLD', status: 'OPEN', severity: 'warning', metricName: 'connections.current', currentValue: 480, threshold: 500, created: new Date(Date.now() - 1800000).toISOString(), clusterName: 'prod-cluster-main' },
  { id: 'alert-004', alertConfigId: 'cfg-004', eventTypeName: 'OUTSIDE_REPLICATION_OPLOG_WINDOW', status: 'OPEN', severity: 'warning', metricName: 'replication.oplog.window', currentValue: 2.1, threshold: 3, created: new Date(Date.now() - 3600000).toISOString(), clusterName: 'prod-cluster-main' },
  { id: 'alert-005', alertConfigId: 'cfg-005', eventTypeName: 'OUTSIDE_METRIC_THRESHOLD', status: 'OPEN', severity: 'warning', metricName: 'system.cpu.norm.user', currentValue: 78.3, threshold: 75, created: DAY_AGO, clusterName: 'staging-cluster-01' },
  { id: 'alert-006', alertConfigId: 'cfg-006', eventTypeName: 'OUTSIDE_METRIC_THRESHOLD', status: 'CLOSED', severity: 'critical', metricName: 'system.memory.utilization', currentValue: 85.0, threshold: 90, created: DAY_AGO, resolved: HOUR_AGO, clusterName: 'prod-cluster-main' },
  { id: 'alert-007', alertConfigId: 'cfg-007', eventTypeName: 'HOST_HAS BEEN_RESTARTED', status: 'CLOSED', severity: 'info', created: WEEK_AGO, resolved: WEEK_AGO, clusterName: 'staging-cluster-01', hostnameAndPort: 'staging-cluster-01-shard-00-01.xxxxx.mongodb.net:27017' },
  { id: 'alert-008', alertConfigId: 'cfg-008', eventTypeName: 'OUTSIDE_METRIC_THRESHOLD', status: 'TRACKING', severity: 'info', metricName: 'db.dataSize', currentValue: 75000000000, threshold: 80000000000, created: DAY_AGO, clusterName: 'prod-analytics-shard' },
  { id: 'alert-009', alertConfigId: 'cfg-009', eventTypeName: 'OUTSIDE_METRIC_THRESHOLD', status: 'OPEN', severity: 'warning', metricName: 'queryTargetingScannedObjectsPerReturned', currentValue: 4520.5, threshold: 1000, created: HOUR_AGO, clusterName: 'prod-analytics-shard' },
  { id: 'alert-010', alertConfigId: 'cfg-010', eventTypeName: 'NO PRIMARY', status: 'CLOSED', severity: 'critical', created: new Date(Date.now() - 172800000).toISOString(), resolved: new Date(Date.now() - 172000000).toISOString(), clusterName: 'staging-test-cluster' },
];

const mockSnapshots: AtlasBackupSnapshot[] = [
  { id: 'snap-001', clusterName: 'prod-cluster-main', snapshotType: 'onDemand', status: 'completed', created: DAY_AGO, expires: new Date(Date.now() + 2592000000).toISOString(), sizeBytes: 10737418240, mongodVersion: '7.0.14', snapshotIds: ['snap-001-part-1'] },
  { id: 'snap-002', clusterName: 'prod-cluster-main', snapshotType: 'scheduled', status: 'completed', created: new Date(Date.now() - 43200000).toISOString(), expires: new Date(Date.now() + 5184000000).toISOString(), sizeBytes: 10212701440, mongodVersion: '7.0.14', snapshotIds: ['snap-002-part-1'] },
  { id: 'snap-003', clusterName: 'prod-analytics-shard', snapshotType: 'scheduled', status: 'completed', created: new Date(Date.now() - 86400000).toISOString(), expires: new Date(Date.now() + 5184000000).toISOString(), sizeBytes: 53687091200, mongodVersion: '7.0.14', snapshotIds: ['snap-003-part-1', 'snap-003-part-2'] },
  { id: 'snap-004', clusterName: 'prod-analytics-shard', snapshotType: 'onDemand', status: 'inProgress', created: HOUR_AGO, sizeBytes: 0, mongodVersion: '7.0.14' },
  { id: 'snap-005', clusterName: 'staging-cluster-01', snapshotType: 'scheduled', status: 'completed', created: new Date(Date.now() - 86400000).toISOString(), expires: new Date(Date.now() + 604800000).toISOString(), sizeBytes: 2147483648, mongodVersion: '7.0.14', snapshotIds: ['snap-005-part-1'] },
];

const mockOverviewStats: AtlasOverviewStats = {
  totalConnections: 3,
  activeConnections: 2,
  totalClusters: 5,
  healthyClusters: 3,
  warningClusters: 1,
  criticalClusters: 1,
  openAlerts: 6,
};

// ---------------------------------------------------------------------------
// API Functions
// ---------------------------------------------------------------------------

export const dbMonitoringMongodbAtlasApi = {
  // Health
  async health(): Promise<{ status: string }> {
    if (config.useMock) return { status: 'ok' };
    return iamClient.get(DB_MONGODB_ATLAS_ENDPOINTS.HEALTH);
  },

  // Overview
  async getOverview(): Promise<AtlasOverviewStats> {
    if (config.useMock) return mockOverviewStats;
    return iamClient.get(DB_MONGODB_ATLAS_ENDPOINTS.OVERVIEW);
  },

  // Connections
  async listConnections(): Promise<AtlasConnectionListResult> {
    if (config.useMock) return { connections: mockConnections, total: mockConnections.length };
    return iamClient.get(DB_MONGODB_ATLAS_ENDPOINTS.LIST_CONNECTIONS);
  },

  async getConnection(id: string): Promise<AtlasConnection> {
    if (config.useMock) return mockConnections.find((c) => c.id === id) || mockConnections[0];
    return iamClient.get(DB_MONGODB_ATLAS_ENDPOINTS.GET_CONNECTION(id));
  },

  async createConnection(data: CreateAtlasConnectionRequest): Promise<AtlasConnection> {
    if (config.useMock) {
      const newConn: AtlasConnection = {
        id: 'atlas-conn-new-' + Date.now(),
        organizationId: 'a0000000-0000-0000-0000-000000000001',
        workspaceId: 'ws-00000000-0000-0000-0000-000000000001',
        name: data.name,
        atlasGroupId: data.atlasGroupId,
        atlasOrgId: data.atlasOrgId,
        publicKey: data.publicKey,
        status: 'active',
        collectionInterval: data.collectionInterval || 60,
        clusterCount: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      return newConn;
    }
    return iamClient.post(DB_MONGODB_ATLAS_ENDPOINTS.CREATE_CONNECTION, data);
  },

  async updateConnection(id: string, data: UpdateAtlasConnectionRequest): Promise<AtlasConnection> {
    if (config.useMock) {
      const existing = mockConnections.find((c) => c.id === id) || mockConnections[0];
      return { ...existing, ...data, updatedAt: new Date().toISOString() };
    }
    return iamClient.patch(DB_MONGODB_ATLAS_ENDPOINTS.UPDATE_CONNECTION(id), data);
  },

  async deleteConnection(id: string): Promise<void> {
    if (config.useMock) return;
    return iamClient.delete(DB_MONGODB_ATLAS_ENDPOINTS.DELETE_CONNECTION(id));
  },

  async testConnection(id: string): Promise<{ success: boolean; message: string }> {
    if (config.useMock) {
      await new Promise((r) => setTimeout(r, 1500));
      if (id === 'atlas-conn-dev-003') return { success: false, message: 'API key expired. Please update credentials.' };
      return { success: true, message: 'Connection successful. 2 clusters discovered.' };
    }
    return iamClient.post(DB_MONGODB_ATLAS_ENDPOINTS.TEST_CONNECTION(id));
  },

  async syncClusters(id: string): Promise<{ synced: number }> {
    if (config.useMock) {
      await new Promise((r) => setTimeout(r, 2000));
      const clusters = mockClusters[id] || [];
      return { synced: clusters.length };
    }
    return iamClient.post(DB_MONGODB_ATLAS_ENDPOINTS.SYNC_CLUSTERS(id));
  },

  // Clusters
  async getClusters(connectionId: string): Promise<AtlasClusterListResult> {
    if (config.useMock) {
      const clusters = mockClusters[connectionId] || [];
      return { clusters, total: clusters.length };
    }
    return iamClient.get(DB_MONGODB_ATLAS_ENDPOINTS.GET_CLUSTERS(connectionId));
  },

  // Metrics
  async getMetrics(connectionId: string, clusterName: string, params?: AtlasMetricsRequest): Promise<AtlasMetricsResponse> {
    if (config.useMock) {
      const names = params?.metricNames?.split(',') || [
        'system.cpu.norm.user',
        'system.memory.utilization',
        'system.disk.io_utilization',
        'connections.current',
        'db.dataSize',
      ];
      return generateAtlasMetrics(names, params?.step ? 60 : 60);
    }
    const qs = new URLSearchParams();
    if (params?.metricNames) qs.set('metricNames', params.metricNames);
    if (params?.from) qs.set('from', params.from);
    if (params?.to) qs.set('to', params.to);
    if (params?.step) qs.set('step', params.step);
    if (params?.period) qs.set('period', params.period);
    return iamClient.get(`${DB_MONGODB_ATLAS_ENDPOINTS.GET_METRICS(connectionId, clusterName)}?${qs.toString()}`);
  },

  // Slow Queries
  async getSlowQueries(connectionId: string, clusterName: string, params?: AtlasSlowQueryParams): Promise<AtlasSlowQuery[]> {
    if (config.useMock) {
      let results = [...mockSlowQueries];
      if (params?.namespace) results = results.filter((q) => q.namespace === params.namespace);
      if (params?.threshold) results = results.filter((q) => q.executionTimeMs >= params.threshold!);
      if (params?.limit) results = results.slice(0, params.limit);
      return results;
    }
    const qs = new URLSearchParams();
    if (params?.from) qs.set('from', params.from);
    if (params?.to) qs.set('to', params.to);
    if (params?.threshold) qs.set('threshold', String(params.threshold));
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.namespace) qs.set('namespace', params.namespace);
    return iamClient.get(`${DB_MONGODB_ATLAS_ENDPOINTS.GET_SLOW_QUERIES(connectionId, clusterName)}?${qs.toString()}`);
  },

  // Alerts
  async getAlerts(connectionId: string, params?: { status?: string; severity?: string }): Promise<AtlasAlert[]> {
    if (config.useMock) {
      let results = mockAlerts.filter((a) => a.clusterName && mockClusters[connectionId]?.some((c) => c.clusterName === a.clusterName));
      if (!results.length) results = mockAlerts;
      if (params?.status) results = results.filter((a) => a.status === params.status);
      if (params?.severity) results = results.filter((a) => a.severity === params.severity);
      return results;
    }
    const qs = new URLSearchParams();
    if (params?.status) qs.set('status', params.status);
    if (params?.severity) qs.set('severity', params.severity);
    return iamClient.get(`${DB_MONGODB_ATLAS_ENDPOINTS.GET_ALERTS(connectionId)}?${qs.toString()}`);
  },

  // Snapshots
  async getSnapshots(connectionId: string, clusterName: string): Promise<AtlasBackupSnapshot[]> {
    if (config.useMock) return mockSnapshots.filter((s) => s.clusterName === clusterName);
    return iamClient.get(DB_MONGODB_ATLAS_ENDPOINTS.GET_SNAPSHOTS(connectionId, clusterName));
  },
};
