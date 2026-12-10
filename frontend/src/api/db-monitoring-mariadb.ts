import { iamClient } from './iam';
import { config } from '@/config';
import type {
  MariadbInstance,
  MariadbOverviewStats,
  MariadbInstanceListResult,
  QueryCacheMetrics,
  AriaMetrics,
  ColumnStoreMetrics,
  SpiderMetrics,
  ThreadPoolMetrics,
  ReplicationChannels,
  UserStats,
} from '../types/db-monitoring-mariadb';

// Mock data for development
const mockQueryCacheMetrics: QueryCacheMetrics = {
  hitRatio: 0.72,
  fragmentation: 0.15,
  memoryUtilization: 0.68,
  queriesInCache: 1523,
  freeMemory: 1048576,
  lowmemPrunes: 2.5,
  timeSeries: {
    hitRatio: generateMockTimeSeries(0.7, 0.05),
    fragmentation: generateMockTimeSeries(0.15, 0.02),
    memoryUtilization: generateMockTimeSeries(0.68, 0.03),
    queriesInCache: generateMockTimeSeries(1500, 100),
    freeMemory: generateMockTimeSeries(1000000, 100000),
    lowmemPrunes: generateMockTimeSeries(2, 1),
  },
};

const mockAriaMetrics: AriaMetrics = {
  pagecacheHitRatio: 0.98,
  blocksUsed: 8523,
  blocksUnused: 1477,
  blocksNotFlushed: 23,
  readRequests: 1523423,
  reads: 28456,
  writeRequests: 42523,
  writes: 42523,
  timeSeries: {
    pagecacheHitRatio: generateMockTimeSeries(0.98, 0.01),
    blocksUsed: generateMockTimeSeries(8500, 100),
    blocksUnused: generateMockTimeSeries(1500, 100),
    blocksNotFlushed: generateMockTimeSeries(20, 5),
    readRequests: generateMockTimeSeries(1500000, 50000),
    reads: generateMockTimeSeries(28000, 2000),
    writeRequests: generateMockTimeSeries(42000, 1000),
    writes: generateMockTimeSeries(42000, 1000),
  },
};

const mockColumnStoreMetrics: ColumnStoreMetrics = {
  extentTotal: 1024,
  extentUsed: 856,
  pmCacheHitRatio: 0.92,
  pmCacheBlocksUsed: 7243,
  pmCacheBlocksTotal: 8192,
  batchInsertRows: 152342,
  batchInsertBlocks: 234,
  timeSeries: {
    extentTotal: generateMockTimeSeries(1024, 10),
    extentUsed: generateMockTimeSeries(850, 20),
    pmCacheHitRatio: generateMockTimeSeries(0.92, 0.02),
    pmCacheBlocksUsed: generateMockTimeSeries(7200, 100),
    pmCacheBlocksTotal: generateMockTimeSeries(8192, 50),
    batchInsertRows: generateMockTimeSeries(150000, 10000),
    batchInsertBlocks: generateMockTimeSeries(230, 20),
  },
};

const mockSpiderMetrics: SpiderMetrics = {
  connPoolUsed: 18,
  connPoolTotal: 24,
  linkErrors: 0.5,
  linkThreadsRunning: 8,
  directErrors: 0.1,
  connPoolUtilization: 0.75,
  timeSeries: {
    connPoolUsed: generateMockTimeSeries(18, 2),
    connPoolTotal: generateMockTimeSeries(24, 0),
    linkErrors: generateMockTimeSeries(0.5, 0.2),
    linkThreadsRunning: generateMockTimeSeries(8, 1),
    directErrors: generateMockTimeSeries(0.1, 0.1),
  },
};

const mockThreadPoolMetrics: ThreadPoolMetrics = {
  threads: 20,
  activeThreads: 12,
  idleThreads: 8,
  overflows: 0.2,
  waits: 152,
  queues: 3,
  utilization: 0.6,
  timeSeries: {
    threads: generateMockTimeSeries(20, 0),
    activeThreads: generateMockTimeSeries(12, 2),
    idleThreads: generateMockTimeSeries(8, 2),
    overflows: generateMockTimeSeries(0.2, 0.1),
    waits: generateMockTimeSeries(150, 10),
    queues: generateMockTimeSeries(3, 1),
  },
};

const mockReplicationChannels: ReplicationChannels = {
  channels: [
    {
      name: 'master-1',
      ioRunning: true,
      sqlRunning: true,
      lagSeconds: 0,
      gtidPos: '0-1-15234',
      lastError: '',
      retriedTransactions: 0,
      ioState: 'Waiting for master to send event',
      sqlState: 'Slave has read all relay log; waiting for more updates',
      masterHost: 'master1.example.com',
      masterPort: 3306,
      masterServerId: 1,
      connectionName: 'master-1',
    },
    {
      name: 'master-2',
      ioRunning: true,
      sqlRunning: true,
      lagSeconds: 1,
      gtidPos: '0-2-8765',
      lastError: '',
      retriedTransactions: 2,
      ioState: 'Waiting for master to send event',
      sqlState: 'Reading event from the relay log',
      masterHost: 'master2.example.com',
      masterPort: 3306,
      masterServerId: 2,
      connectionName: 'master-2',
    },
  ],
  total: 2,
  healthyChannels: 2,
  unhealthyChannels: 0,
  maxLagSeconds: 1,
  hasErrors: false,
};

const mockUserStats: UserStats = {
  users: [
    {
      user: 'app_user',
      totalConnections: 15234,
      concurrentConnections: 8,
      cpuTime: 15234.56,
      rowsRead: 152345234,
      rowsWritten: 234234,
      busyTime: 12345.67,
      selectCommands: 1234567,
      updateCommands: 23456,
      otherCommands: 1234,
    },
    {
      user: 'admin_user',
      totalConnections: 2345,
      concurrentConnections: 2,
      cpuTime: 2345.12,
      rowsRead: 2345678,
      rowsWritten: 12345,
      busyTime: 1234.56,
      selectCommands: 234567,
      updateCommands: 1234,
      otherCommands: 567,
    },
    {
      user: 'report_user',
      totalConnections: 5678,
      concurrentConnections: 4,
      cpuTime: 5678.34,
      rowsRead: 56789012,
      rowsWritten: 567,
      busyTime: 3456.78,
      selectCommands: 567890,
      updateCommands: 123,
      otherCommands: 89,
    },
  ],
  pagination: {
    total: 15,
    page: 1,
    pageSize: 50,
    totalPages: 1,
  },
};

// Helper function to generate mock time series data
function generateMockTimeSeries(baseValue: number, variance: number, count = 20) {
  const data = [];
  const now = Date.now();
  for (let i = 0; i < count; i++) {
    const time = new Date(now - (count - i) * 60000); // 1-minute intervals
    const value = baseValue + (Math.random() - 0.5) * 2 * variance;
    data.push({
      time: time.toISOString(),
      value: Math.max(0, value),
    });
  }
  return data;
}

/**
 * MariaDB Monitoring API Client
 */
export const mariaDBMonitoringApi = {
  /**
   * Get query cache metrics for a MariaDB instance
   */
  async getQueryCacheMetrics(
    instanceId: string,
    params?: {
      from?: string;
      to?: string;
    },
  ): Promise<QueryCacheMetrics> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 100));
      return mockQueryCacheMetrics;
    }

    return iamClient.get<QueryCacheMetrics>(`/db-monitoring/mysql/instances/${instanceId}/mariadb/query-cache`, {
      params,
    });
  },

  /**
   * Get Aria engine metrics for a MariaDB instance
   */
  async getAriaMetrics(
    instanceId: string,
    params?: {
      from?: string;
      to?: string;
    },
  ): Promise<AriaMetrics> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 100));
      return mockAriaMetrics;
    }

    return iamClient.get<AriaMetrics>(`/db-monitoring/mysql/instances/${instanceId}/mariadb/aria`, {
      params,
    });
  },

  /**
   * Get ColumnStore metrics for a MariaDB instance
   */
  async getColumnStoreMetrics(
    instanceId: string,
    params?: {
      from?: string;
      to?: string;
    },
  ): Promise<ColumnStoreMetrics> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 100));
      return mockColumnStoreMetrics;
    }

    return iamClient.get<ColumnStoreMetrics>(`/db-monitoring/mysql/instances/${instanceId}/mariadb/columnstore`, {
      params,
    });
  },

  /**
   * Get Spider engine metrics for a MariaDB instance
   */
  async getSpiderMetrics(
    instanceId: string,
    params?: {
      from?: string;
      to?: string;
    },
  ): Promise<SpiderMetrics> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 100));
      return mockSpiderMetrics;
    }

    return iamClient.get<SpiderMetrics>(`/db-monitoring/mysql/instances/${instanceId}/mariadb/spider`, {
      params,
    });
  },

  /**
   * Get thread pool metrics for a MariaDB instance
   */
  async getThreadPoolMetrics(
    instanceId: string,
    params?: {
      from?: string;
      to?: string;
    },
  ): Promise<ThreadPoolMetrics> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 100));
      return mockThreadPoolMetrics;
    }

    return iamClient.get<ThreadPoolMetrics>(`/db-monitoring/mysql/instances/${instanceId}/mariadb/thread-pool`, {
      params,
    });
  },

  /**
   * Get user statistics for a MariaDB instance
   */
  async getUserStats(
    instanceId: string,
    params?: {
      from?: string;
      to?: string;
      sortBy?: string;
      order?: 'ASC' | 'DESC';
      page?: number;
      pageSize?: number;
    },
  ): Promise<UserStats> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 100));
      return mockUserStats;
    }

    return iamClient.get<UserStats>(`/db-monitoring/mysql/instances/${instanceId}/mariadb/user-stats`, {
      params: {
        sortBy: 'cpu_time',
        order: 'DESC',
        page: 1,
        pageSize: 50,
        ...params,
      },
    });
  },

  /**
   * Get multi-source replication channels for a MariaDB instance
   */
  async getReplicationChannels(
    instanceId: string,
    params?: {
      from?: string;
      to?: string;
    },
  ): Promise<ReplicationChannels> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 100));
      return mockReplicationChannels;
    }

    return iamClient.get<ReplicationChannels>(`/db-monitoring/mysql/instances/${instanceId}/mariadb/replication-channels`, {
      params,
    });
  },
};

// Scaffold instance management API (for store + views)
const BASE = '/db-monitoring/mariadb';

export const DB_MARIADB_ENDPOINTS = {
  LIST_INSTANCES: `${BASE}/instances`,
  GET_INSTANCE: (id: string) => `${BASE}/instances/${id}`,
  GET_OVERVIEW_STATS: `${BASE}/overview`,
  HEALTH: `${BASE}/health`,
};

const mockMariadbInstances: MariadbInstance[] = [
  {
    id: 'mock-mariadb-001',
    name: 'MariaDB-prod-01',
    host: 'mariadb-prod.internal',
    port: 3306,
    status: 'healthy',
    organizationId: 'a0000000-0000-0000-0000-000000000001',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

const mockMariadbOverviewStats: MariadbOverviewStats = {
  totalInstances: 1,
  healthyInstances: 1,
  warningInstances: 0,
  criticalInstances: 0,
};

export const dbMonitoringMariadbApi = {
  async listInstances(): Promise<MariadbInstanceListResult> {
    if (config.useMock) return { instances: mockMariadbInstances, total: mockMariadbInstances.length };
    return iamClient.get<MariadbInstanceListResult>(DB_MARIADB_ENDPOINTS.LIST_INSTANCES);
  },
  async getInstance(id: string): Promise<MariadbInstance> {
    if (config.useMock) return mockMariadbInstances[0];
    return iamClient.get<MariadbInstance>(DB_MARIADB_ENDPOINTS.GET_INSTANCE(id));
  },
  async getOverviewStats(): Promise<MariadbOverviewStats> {
    if (config.useMock) return mockMariadbOverviewStats;
    return iamClient.get<MariadbOverviewStats>(DB_MARIADB_ENDPOINTS.GET_OVERVIEW_STATS);
  },
};

export default mariaDBMonitoringApi;
