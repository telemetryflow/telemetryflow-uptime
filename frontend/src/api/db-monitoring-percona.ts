import { iamClient } from './iam';
import { config } from '@/config';
import type {
  PerconaInstance,
  PerconaOverviewStats,
  PerconaInstanceListResult,
  QueryResponseTimeMetrics,
  PXCClusterMetrics,
  PerconaThreadPoolMetrics,
  XtraBackupMetrics,
  AuditMetrics,
  PerconaUserStats,
} from '../types/db-monitoring-percona';

function generateMockTimeSeries(baseValue: number, variance: number, count = 20) {
  const data = [];
  const now = Date.now();
  for (let i = 0; i < count; i++) {
    const time = new Date(now - (count - i) * 60000);
    const value = baseValue + (Math.random() - 0.5) * 2 * variance;
    data.push({ time: time.toISOString(), value: Math.max(0, value) });
  }
  return data;
}

const mockQRT: QueryResponseTimeMetrics = {
  p50: 0.12,
  p95: 2.45,
  p99: 8.76,
  pctBelow1ms: 0.65,
  pctAbove100ms: 0.03,
  buckets: {},
  timeSeries: {
    p50: generateMockTimeSeries(0.12, 0.02),
    p95: generateMockTimeSeries(2.45, 0.5),
    p99: generateMockTimeSeries(8.76, 1.0),
    pctBelow1ms: generateMockTimeSeries(0.65, 0.05),
    pctAbove100ms: generateMockTimeSeries(0.03, 0.01),
  },
};

const mockPXC: PXCClusterMetrics = {
  clusterHealth: 1,
  flowControlImpact: 0.02,
  certificationEfficiency: 0.998,
  writeThroughput: 15234567,
  replicationThroughput: 12876543,
  timeSeries: {
    clusterHealth: generateMockTimeSeries(1, 0),
    flowControlImpact: generateMockTimeSeries(0.02, 0.01),
    certificationEfficiency: generateMockTimeSeries(0.998, 0.001),
    writeThroughput: generateMockTimeSeries(15000000, 2000000),
    replicationThroughput: generateMockTimeSeries(12000000, 1500000),
  },
};

const mockThreadPool: PerconaThreadPoolMetrics = {
  threads: 32,
  activeThreads: 18,
  idleThreads: 14,
  overflows: 0.5,
  waits: 342,
  queues: 5,
  highPrioThreads: 8,
  highPrioOverflows: 0.1,
  utilization: 0.56,
  timeSeries: {
    threads: generateMockTimeSeries(32, 0),
    activeThreads: generateMockTimeSeries(18, 3),
    idleThreads: generateMockTimeSeries(14, 3),
    overflows: generateMockTimeSeries(0.5, 0.2),
    waits: generateMockTimeSeries(340, 20),
    queues: generateMockTimeSeries(5, 2),
    highPrioThreads: generateMockTimeSeries(8, 1),
    highPrioOverflows: generateMockTimeSeries(0.1, 0.05),
    utilization: generateMockTimeSeries(0.56, 0.05),
  },
};

const mockXtraBackup: XtraBackupMetrics = {
  changedPages: 45234,
  oldestLsn: 56789012345,
  timeSeries: {
    changedPages: generateMockTimeSeries(45000, 5000),
    oldestLsn: generateMockTimeSeries(56789000000, 1000000),
  },
};

const mockAudit: AuditMetrics = {
  events: 1523456,
  eventsFiltered: 87654,
  eventsLost: 0,
  eventsWritten: 1435802,
  logSize: 536870912,
  timeSeries: {
    events: generateMockTimeSeries(1500000, 100000),
    eventsFiltered: generateMockTimeSeries(87000, 5000),
    eventsLost: generateMockTimeSeries(0, 0),
    eventsWritten: generateMockTimeSeries(1400000, 80000),
    logSize: generateMockTimeSeries(536870912, 10000000),
  },
};

const mockUserStats: PerconaUserStats = {
  users: [
    { user: 'app_user', totalConnections: 23456, concurrentConnections: 12, cpuTime: 23456.78, rowsRead: 234567890, rowsWritten: 345678, busyTime: 19876.54, selectCommands: 2345678, updateCommands: 34567 },
    { user: 'admin_user', totalConnections: 3456, concurrentConnections: 2, cpuTime: 3456.12, rowsRead: 3456789, rowsWritten: 23456, busyTime: 2345.67, selectCommands: 345678, updateCommands: 2345 },
    { user: 'readonly_user', totalConnections: 12345, concurrentConnections: 8, cpuTime: 12345.67, rowsRead: 123456789, rowsWritten: 0, busyTime: 8765.43, selectCommands: 1234567, updateCommands: 0 },
  ],
  pagination: { total: 8, page: 1, pageSize: 50 },
};

export const perconaMonitoringApi = {
  async getQueryResponseTime(instanceId: string, params?: { from?: string; to?: string }): Promise<QueryResponseTimeMetrics> {
    if (config.useMock) { await new Promise(r => setTimeout(r, 100)); return mockQRT; }
    return iamClient.get<QueryResponseTimeMetrics>(`/db-monitoring/mysql/instances/${instanceId}/percona/query-response-time`, { params });
  },

  async getPXCClusterStatus(instanceId: string, params?: { from?: string; to?: string }): Promise<PXCClusterMetrics> {
    if (config.useMock) { await new Promise(r => setTimeout(r, 100)); return mockPXC; }
    return iamClient.get<PXCClusterMetrics>(`/db-monitoring/mysql/instances/${instanceId}/percona/pxc`, { params });
  },

  async getThreadPoolMetrics(instanceId: string, params?: { from?: string; to?: string }): Promise<PerconaThreadPoolMetrics> {
    if (config.useMock) { await new Promise(r => setTimeout(r, 100)); return mockThreadPool; }
    return iamClient.get<PerconaThreadPoolMetrics>(`/db-monitoring/mysql/instances/${instanceId}/percona/threadpool`, { params });
  },

  async getUserStats(instanceId: string, params?: { from?: string; to?: string; sortBy?: string; order?: string; page?: number; pageSize?: number }): Promise<PerconaUserStats> {
    if (config.useMock) { await new Promise(r => setTimeout(r, 100)); return mockUserStats; }
    return iamClient.get<PerconaUserStats>(`/db-monitoring/mysql/instances/${instanceId}/percona/user-stats`, { params });
  },

  async getXtraBackupMetrics(instanceId: string, params?: { from?: string; to?: string }): Promise<XtraBackupMetrics> {
    if (config.useMock) { await new Promise(r => setTimeout(r, 100)); return mockXtraBackup; }
    return iamClient.get<XtraBackupMetrics>(`/db-monitoring/mysql/instances/${instanceId}/percona/xtrabackup`, { params });
  },

  async getAuditMetrics(instanceId: string, params?: { from?: string; to?: string }): Promise<AuditMetrics> {
    if (config.useMock) { await new Promise(r => setTimeout(r, 100)); return mockAudit; }
    return iamClient.get<AuditMetrics>(`/db-monitoring/mysql/instances/${instanceId}/percona/audit`, { params });
  },
};

// Scaffold instance management API (for store + views)
const BASE = '/db-monitoring/percona';

export const DB_PERCONA_ENDPOINTS = {
  LIST_INSTANCES: `${BASE}/instances`,
  GET_INSTANCE: (id: string) => `${BASE}/instances/${id}`,
  GET_OVERVIEW_STATS: `${BASE}/overview`,
  HEALTH: `${BASE}/health`,
};

const mockPerconaInstances: PerconaInstance[] = [
  {
    id: 'mock-percona-001',
    name: 'Percona-prod-01',
    host: 'percona-prod.internal',
    port: 3306,
    status: 'healthy',
    organizationId: 'a0000000-0000-0000-0000-000000000001',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

const mockPerconaOverviewStats: PerconaOverviewStats = {
  totalInstances: 1,
  healthyInstances: 1,
  warningInstances: 0,
  criticalInstances: 0,
};

export const dbMonitoringPerconaApi = {
  async listInstances(): Promise<PerconaInstanceListResult> {
    if (config.useMock) return { instances: mockPerconaInstances, total: mockPerconaInstances.length };
    return iamClient.get<PerconaInstanceListResult>(DB_PERCONA_ENDPOINTS.LIST_INSTANCES);
  },
  async getInstance(id: string): Promise<PerconaInstance> {
    if (config.useMock) return mockPerconaInstances[0];
    return iamClient.get<PerconaInstance>(DB_PERCONA_ENDPOINTS.GET_INSTANCE(id));
  },
  async getOverviewStats(): Promise<PerconaOverviewStats> {
    if (config.useMock) return mockPerconaOverviewStats;
    return iamClient.get<PerconaOverviewStats>(DB_PERCONA_ENDPOINTS.GET_OVERVIEW_STATS);
  },
};
