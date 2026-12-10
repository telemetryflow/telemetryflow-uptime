import config from '@/config';
import { iamClient } from './iam';
import type {
  MongoInstance,
  MongoReplicaSet,
  ReplicaSetWithMembers,
  TimeSeriesResponse,
  MetricDataPoint,
  SlowQuery,
  QueryFingerprint,
  MongoCollectionStats,
  MongoIndexStats,
  WiredTigerMetrics,
  MongoSummary,
  PaginatedInstances,
  InstanceStatus,
  OplogMetrics,
  ShardingOverview,
  ShardingChunks,
} from '@/types/db-monitoring-mongodb-community';

// ---------------------------------------------------------------------------
// Endpoints
// ---------------------------------------------------------------------------

export const DB_MONGODB_COMMUNITY_ENDPOINTS = {
  HEALTH: '/db-monitoring/mongodb-community/health',
  SUMMARY: '/db-monitoring/mongodb-community/summary',
  LIST_INSTANCES: '/db-monitoring/mongodb-community/instances',
  GET_INSTANCE: (id: string) => `/db-monitoring/mongodb-community/instances/${id}`,
  SYNC_INSTANCE: '/db-monitoring/mongodb-community/instances',
  DELETE_INSTANCE: (id: string) => `/db-monitoring/mongodb-community/instances/${id}`,
  GET_METRICS: (id: string) => `/db-monitoring/mongodb-community/instances/${id}/metrics`,
  GET_INSTANCE_STATUS: (id: string) => `/db-monitoring/mongodb-community/instances/${id}/status`,
  LIST_REPLICA_SETS: '/db-monitoring/mongodb-community/replica-sets',
  GET_REPLICA_SET: (id: string) => `/db-monitoring/mongodb-community/replica-sets/${id}`,
  GET_OPLOG: (id: string) => `/db-monitoring/mongodb-community/instances/${id}/oplog`,
  SHARDING_OVERVIEW: '/db-monitoring/mongodb-community/sharding/overview',
  SHARDING_CHUNKS: (id: string) => `/db-monitoring/mongodb-community/instances/${id}/sharding/chunks`,
  SLOW_QUERIES: (id: string) => `/db-monitoring/mongodb-community/instances/${id}/slow-queries`,
  FINGERPRINTS: (id: string) => `/db-monitoring/mongodb-community/instances/${id}/fingerprints`,
  COLLECTIONS: (id: string) => `/db-monitoring/mongodb-community/instances/${id}/collections`,
  INDEXES: (id: string, db: string, col: string) =>
    `/db-monitoring/mongodb-community/instances/${id}/collections/${db}/${col}/indexes`,
  WIREDTIGER: (id: string) => `/db-monitoring/mongodb-community/instances/${id}/wiredtiger`,
  ANALYZE_QUERY: (id: string) => `/db-monitoring/mongodb-community/instances/${id}/analyze-query`,
  ANALYZE_COLLECTION: (id: string) => `/db-monitoring/mongodb-community/instances/${id}/analyze-collection`,
};

// ---------------------------------------------------------------------------
// Mock Data
// ---------------------------------------------------------------------------

const NOW = new Date().toISOString();
const HOUR_AGO = new Date(Date.now() - 3600000).toISOString();

const mockInstances: MongoInstance[] = [
  {
    id: 'mongo-inst-001',
    organizationId: 'a0000000-0000-0000-0000-000000000001',
    instanceAddress: 'mongodb-primary.internal:27017',
    replicaSet: 'rs0',
    memberState: 'PRIMARY',
    mongodbVersion: '7.0.12',
    isMongos: false,
    lastSeenAt: NOW,
    status: 'healthy',
    metadata: { host: 'mongodb-primary.internal', port: 27017, storageEngine: 'wiredTiger', databaseCount: 5 },
    createdAt: '2025-01-01T00:00:00.000Z',
    updatedAt: NOW,
  },
  {
    id: 'mongo-inst-002',
    organizationId: 'a0000000-0000-0000-0000-000000000001',
    instanceAddress: 'mongodb-secondary-1.internal:27017',
    replicaSet: 'rs0',
    memberState: 'SECONDARY',
    mongodbVersion: '7.0.12',
    isMongos: false,
    lastSeenAt: NOW,
    status: 'healthy',
    metadata: { host: 'mongodb-secondary-1.internal', port: 27017, storageEngine: 'wiredTiger', databaseCount: 5 },
    createdAt: '2025-01-01T00:00:00.000Z',
    updatedAt: NOW,
  },
  {
    id: 'mongo-inst-003',
    organizationId: 'a0000000-0000-0000-0000-000000000001',
    instanceAddress: 'mongodb-secondary-2.internal:27017',
    replicaSet: 'rs0',
    memberState: 'SECONDARY',
    mongodbVersion: '7.0.12',
    isMongos: false,
    lastSeenAt: NOW,
    status: 'healthy',
    metadata: { host: 'mongodb-secondary-2.internal', port: 27017, storageEngine: 'wiredTiger', databaseCount: 5 },
    createdAt: '2025-01-01T00:00:00.000Z',
    updatedAt: NOW,
  },
];

const mockReplicaSets: MongoReplicaSet[] = [
  {
    id: 'mongo-rs-001',
    organizationId: 'a0000000-0000-0000-0000-000000000001',
    name: 'rs0',
    memberCount: 3,
    primaryInstanceId: 'mongo-inst-001',
    status: 'healthy',
    config: {
      _id: 'rs0',
      version: 3,
      members: [
        { host: 'mongodb-primary.internal:27017', priority: 2 },
        { host: 'mongodb-secondary-1.internal:27017', priority: 1 },
        { host: 'mongodb-secondary-2.internal:27017', priority: 1 },
      ],
    },
    createdAt: '2025-01-01T00:00:00.000Z',
    updatedAt: NOW,
  },
];

const mockSummary: MongoSummary = {
  totalInstances: 3,
  healthyInstances: 3,
  warningInstances: 0,
  criticalInstances: 0,
  unknownInstances: 0,
  totalReplicaSets: 1,
  healthyReplicaSets: 1,
  instances: mockInstances,
};

function generateTimeSeries(metricNames: string[], points = 60): MetricDataPoint[] {
  const result: any[] = [];
  const now = Date.now();
  for (const name of metricNames) {
    for (let i = 0; i < points; i++) {
      const ts = new Date(now - (points - i) * 60000);
      result.push({
        timestamp: ts.toISOString(),
        metricName: name,
        avgValue: Math.random() * 100,
        minValue: Math.random() * 50,
        maxValue: 50 + Math.random() * 100,
        count: Math.floor(Math.random() * 10) + 1,
      });
    }
  }
  return result;
}

const mockSlowQueries: SlowQuery[] = [
  { timestamp: HOUR_AGO, database: 'app_db', collection: 'orders', operation: 'find', fingerprint: 'db.orders.find({ status: ? })', millis: 1250, docsExamined: 50000, keysExamined: 100, docsReturned: 25 },
  { timestamp: HOUR_AGO, database: 'app_db', collection: 'users', operation: 'aggregate', fingerprint: 'db.users.aggregate([...])', millis: 890, docsExamined: 30000, keysExamined: 500, docsReturned: 100 },
  { timestamp: HOUR_AGO, database: 'analytics', collection: 'events', operation: 'find', fingerprint: 'db.events.find({ ts: { $gt: ? } })', millis: 650, docsExamined: 100000, keysExamined: 2000, docsReturned: 500 },
  { timestamp: HOUR_AGO, database: 'app_db', collection: 'sessions', operation: 'update', fingerprint: 'db.sessions.updateOne({ _id: ? }, ...)', millis: 420, docsExamined: 1, keysExamined: 1, docsReturned: 1 },
];

const mockFingerprints: QueryFingerprint[] = [
  { fingerprint: 'db.orders.find({ status: ? })', operation: 'find', database: 'app_db', collection: 'orders', totalCount: 1250, avgMillis: 45, maxMillis: 1250, sumDocsExamined: 625000, sumDocsReturned: 3125 },
  { fingerprint: 'db.users.aggregate([...])', operation: 'aggregate', database: 'app_db', collection: 'users', totalCount: 300, avgMillis: 120, maxMillis: 890, sumDocsExamined: 90000, sumDocsReturned: 30000 },
  { fingerprint: 'db.events.find({ ts: { $gt: ? } })', operation: 'find', database: 'analytics', collection: 'events', totalCount: 500, avgMillis: 35, maxMillis: 650, sumDocsExamined: 500000, sumDocsReturned: 25000 },
];

const mockCollections: MongoCollectionStats[] = [
  { database: 'app_db', collection: 'orders', documentCount: 1500000, dataSize: 1073741824, indexSize: 268435456, avgDocSize: 715, indexCount: 5 },
  { database: 'app_db', collection: 'users', documentCount: 500000, dataSize: 536870912, indexSize: 134217728, avgDocSize: 1073, indexCount: 4 },
  { database: 'app_db', collection: 'sessions', documentCount: 200000, dataSize: 107374182, indexSize: 53687091, avgDocSize: 536, indexCount: 3 },
  { database: 'analytics', collection: 'events', documentCount: 5000000, dataSize: 3221225472, indexSize: 805306368, avgDocSize: 644, indexCount: 6 },
  { database: 'analytics', collection: 'metrics', documentCount: 10000000, dataSize: 6442450944, indexSize: 1610612736, avgDocSize: 644, indexCount: 3 },
];

const mockIndexes: MongoIndexStats[] = [
  { name: '_id_', keys: { _id: 1 }, size: 67108864, accesses: 5000000, hitRatio: 0.99 },
  { name: 'status_1', keys: { status: 1 }, size: 33554432, accesses: 2000000, hitRatio: 0.95 },
  { name: 'created_at_-1', keys: { created_at: -1 }, size: 50331648, accesses: 1500000, hitRatio: 0.92 },
  { name: 'user_id_1_status_1', keys: { user_id: 1, status: 1 }, size: 41943040, accesses: 800000, hitRatio: 0.88 },
];

// ---------------------------------------------------------------------------
// API Functions
// ---------------------------------------------------------------------------

export const dbMonitoringMongodbCommunityApi = {
  // Health
  async health(): Promise<{ status: string }> {
    if (config.useMock) return { status: 'ok' };
    return iamClient.get(DB_MONGODB_COMMUNITY_ENDPOINTS.HEALTH);
  },

  // Summary
  async getSummary(): Promise<MongoSummary> {
    if (config.useMock) return mockSummary;
    return iamClient.get(DB_MONGODB_COMMUNITY_ENDPOINTS.SUMMARY);
  },

  // Instances
  async listInstances(params?: { status?: string; replicaSet?: string; page?: number; limit?: number }): Promise<PaginatedInstances> {
    if (config.useMock) {
      const filtered = params?.status
        ? mockInstances.filter((i) => i.status === params.status)
        : mockInstances;
      return { data: filtered, total: filtered.length, page: 1, limit: 20, totalPages: 1 };
    }
    const qs = new URLSearchParams();
    if (params?.status) qs.set('status', params.status);
    if (params?.replicaSet) qs.set('replicaSet', params.replicaSet);
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    return iamClient.get(`${DB_MONGODB_COMMUNITY_ENDPOINTS.LIST_INSTANCES}?${qs.toString()}`);
  },

  async getInstance(id: string): Promise<MongoInstance> {
    if (config.useMock) return mockInstances[0];
    return iamClient.get(DB_MONGODB_COMMUNITY_ENDPOINTS.GET_INSTANCE(id));
  },

  async syncInstance(data: Partial<MongoInstance>): Promise<{ id: string }> {
    if (config.useMock) return { id: 'mock-synced-' + Date.now() };
    return iamClient.post(DB_MONGODB_COMMUNITY_ENDPOINTS.SYNC_INSTANCE, data);
  },

  async deleteInstance(id: string): Promise<void> {
    if (config.useMock) return;
    return iamClient.delete(DB_MONGODB_COMMUNITY_ENDPOINTS.DELETE_INSTANCE(id));
  },

  // Metrics
  async getMetrics(id: string, params: { metricNames?: string; from?: string; to?: string; step?: string }): Promise<TimeSeriesResponse> {
    if (config.useMock) {
      const names = params.metricNames?.split(',') || ['db.mongodb.connections.current'];
      return {
        instanceId: id,
        from: params.from || HOUR_AGO,
        to: params.to || NOW,
        step: 60,
        table: 'db_mongodb_metrics',
        series: generateTimeSeries(names),
      };
    }
    const qs = new URLSearchParams();
    if (params.metricNames) qs.set('metric_names', params.metricNames);
    if (params.from) qs.set('from', params.from);
    if (params.to) qs.set('to', params.to);
    if (params.step) qs.set('step', params.step);
    return iamClient.get(`${DB_MONGODB_COMMUNITY_ENDPOINTS.GET_METRICS(id)}?${qs.toString()}`);
  },

  async getInstanceStatus(id: string): Promise<InstanceStatus> {
    if (config.useMock) {
      return {
        ...mockInstances[0],
        latestMetrics: generateTimeSeries(['db.mongodb.connections.current'], 10),
      } as any;
    }
    return iamClient.get(DB_MONGODB_COMMUNITY_ENDPOINTS.GET_INSTANCE_STATUS(id));
  },

  // Replica Sets
  async listReplicaSets(): Promise<MongoReplicaSet[]> {
    if (config.useMock) return mockReplicaSets;
    return iamClient.get(DB_MONGODB_COMMUNITY_ENDPOINTS.LIST_REPLICA_SETS);
  },

  async getReplicaSet(id: string): Promise<ReplicaSetWithMembers> {
    if (config.useMock) {
      return { ...mockReplicaSets[0], members: mockInstances };
    }
    return iamClient.get(DB_MONGODB_COMMUNITY_ENDPOINTS.GET_REPLICA_SET(id));
  },

  // Oplog
  async getOplog(id: string): Promise<OplogMetrics> {
    if (config.useMock) {
      return {
        instanceId: id,
        metrics: generateTimeSeries(['db.mongodb.oplog.size', 'db.mongodb.oplog.window_secs']),
      };
    }
    return iamClient.get(DB_MONGODB_COMMUNITY_ENDPOINTS.GET_OPLOG(id));
  },

  // Sharding
  async getShardingOverview(): Promise<ShardingOverview> {
    if (config.useMock) return { mongosInstances: [], totalShards: 0, databases: [] };
    return iamClient.get(DB_MONGODB_COMMUNITY_ENDPOINTS.SHARDING_OVERVIEW);
  },

  async getShardingChunks(id: string): Promise<ShardingChunks> {
    if (config.useMock) {
      return { instanceId: id, metrics: generateTimeSeries(['db.mongodb.sharding.chunks_total']) };
    }
    return iamClient.get(DB_MONGODB_COMMUNITY_ENDPOINTS.SHARDING_CHUNKS(id));
  },

  // Query Analytics
  async getSlowQueries(id: string, params?: { from?: string; to?: string; threshold?: number; limit?: number }): Promise<SlowQuery[]> {
    if (config.useMock) return mockSlowQueries;
    const qs = new URLSearchParams();
    if (params?.from) qs.set('from', params.from);
    if (params?.to) qs.set('to', params.to);
    if (params?.threshold) qs.set('threshold', String(params.threshold));
    if (params?.limit) qs.set('limit', String(params.limit));
    return iamClient.get(`${DB_MONGODB_COMMUNITY_ENDPOINTS.SLOW_QUERIES(id)}?${qs.toString()}`);
  },

  async getFingerprints(id: string, params?: { from?: string; to?: string; limit?: number }): Promise<QueryFingerprint[]> {
    if (config.useMock) return mockFingerprints;
    const qs = new URLSearchParams();
    if (params?.from) qs.set('from', params.from);
    if (params?.to) qs.set('to', params.to);
    if (params?.limit) qs.set('limit', String(params.limit));
    return iamClient.get(`${DB_MONGODB_COMMUNITY_ENDPOINTS.FINGERPRINTS(id)}?${qs.toString()}`);
  },

  // Collections & Indexes
  async getCollections(id: string, database?: string): Promise<MongoCollectionStats[]> {
    if (config.useMock) {
      if (database) return mockCollections.filter((c) => c.database === database);
      return mockCollections;
    }
    const qs = new URLSearchParams();
    if (database) qs.set('database', database);
    return iamClient.get(`${DB_MONGODB_COMMUNITY_ENDPOINTS.COLLECTIONS(id)}?${qs.toString()}`);
  },

  async getIndexes(id: string, database: string, collection: string): Promise<MongoIndexStats[]> {
    if (config.useMock) return mockIndexes;
    return iamClient.get(DB_MONGODB_COMMUNITY_ENDPOINTS.INDEXES(id, database, collection));
  },

  // WiredTiger
  async getWiredTiger(id: string): Promise<WiredTigerMetrics> {
    if (config.useMock) {
      return {
        instanceId: id,
        metrics: generateTimeSeries([
          'db.mongodb.wiredtiger.cache_bytes',
          'db.mongodb.wiredtiger.cache_evictions',
          'db.mongodb.wiredtiger.cache_hit_ratio',
        ]),
      };
    }
    return iamClient.get(DB_MONGODB_COMMUNITY_ENDPOINTS.WIREDTIGER(id));
  },

  // LLM Analysis
  async analyzeQuery(id: string, fingerprint: string, queryText?: string): Promise<any> {
    if (config.useMock) {
      return { instanceId: id, fingerprint, analysis: 'Query analysis suggestion: Consider adding an index on the filter fields.', suggestions: ['Add compound index'] };
    }
    return iamClient.post(DB_MONGODB_COMMUNITY_ENDPOINTS.ANALYZE_QUERY(id), { fingerprint, queryText });
  },

  async analyzeCollection(id: string, database: string, collection: string): Promise<any> {
    if (config.useMock) {
      return { instanceId: id, database, collection, analysis: 'Collection analysis suggestion: Consider TTL index for time-series data.', suggestions: ['Add TTL index'] };
    }
    return iamClient.post(DB_MONGODB_COMMUNITY_ENDPOINTS.ANALYZE_COLLECTION(id), { database, collection });
  },
};
