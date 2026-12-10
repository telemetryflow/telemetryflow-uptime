import { Test, TestingModule } from '@nestjs/testing';
import { GetAriaMetricsHandler } from '../db-mysql/application/handlers/GetAriaMetrics.handler';
import { GetAuditMetricsHandler } from '../db-mysql/application/handlers/GetAuditMetrics.handler';
import { GetColumnStoreMetricsHandler } from '../db-mysql/application/handlers/GetColumnStoreMetrics.handler';
import { GetInstanceMetricsHandler } from '../db-mysql/application/handlers/GetInstanceMetrics.handler';
import { GetInstanceMetricsSummaryHandler } from '../db-mysql/application/handlers/GetInstanceMetricsSummary.handler';
import { GetInstanceStatsHandler } from '../db-mysql/application/handlers/GetInstanceStats.handler';
import { GetPXCStatusHandler } from '../db-mysql/application/handlers/GetPXCStatus.handler';
import { GetPerconaThreadPoolHandler } from '../db-mysql/application/handlers/GetPerconaThreadPool.handler';
import { GetPerconaUserStatsHandler } from '../db-mysql/application/handlers/GetPerconaUserStats.handler';
import { GetQueryCacheMetricsHandler } from '../db-mysql/application/handlers/GetQueryCacheMetrics.handler';
import { GetQueryDigestDetailHandler } from '../db-mysql/application/handlers/GetQueryDigestDetail.handler';
import { GetQueryResponseTimeHandler } from '../db-mysql/application/handlers/GetQueryResponseTime.handler';
import { GetReplicationChannelsHandler } from '../db-mysql/application/handlers/GetReplicationChannels.handler';
import { GetReplicationStatusHandler } from '../db-mysql/application/handlers/GetReplicationStatus.handler';
import { GetSchemaOverviewHandler } from '../db-mysql/application/handlers/GetSchemaOverview.handler';
import { GetSlowQueryLogHandler } from '../db-mysql/application/handlers/GetSlowQueryLog.handler';
import { GetSpiderMetricsHandler } from '../db-mysql/application/handlers/GetSpiderMetrics.handler';
import { GetTableDetailsHandler } from '../db-mysql/application/handlers/GetTableDetails.handler';
import { GetThreadPoolMetricsHandler } from '../db-mysql/application/handlers/GetThreadPoolMetrics.handler';
import { GetUserStatsHandler } from '../db-mysql/application/handlers/GetUserStats.handler';
import { GetXtraBackupMetricsHandler } from '../db-mysql/application/handlers/GetXtraBackupMetrics.handler';
import { ListQueryDigestsHandler } from '../db-mysql/application/handlers/ListQueryDigests.handler';
import { GetInstanceHandler } from '../db-mysql/application/handlers/GetInstance.handler';
import { ListInstancesHandler } from '../db-mysql/application/handlers/ListInstances.handler';
import { RegisterInstanceHandler } from '../db-mysql/application/handlers/RegisterInstance.handler';
import { UpdateInstanceHandler } from '../db-mysql/application/handlers/UpdateInstance.handler';
import { DeregisterInstanceHandler } from '../db-mysql/application/handlers/DeregisterInstance.handler';
import { MariaDBMetricsService } from '../db-mysql/application/services/MariaDBMetrics.service';
import { PerconaMetricsService } from '../db-mysql/application/services/PerconaMetrics.service';
import { MySQLMetricsService } from '../db-mysql/application/services/MySQLMetrics.service';
import { PerconaUserStatsService } from '../db-mysql/application/services/PerconaUserStats.service';
import { MariaDBUserStatsService } from '../db-mysql/application/services/MariaDBUserStats.service';
import { QueryAnalyticsService } from '../db-mysql/application/services/QueryAnalytics.service';
import { SchemaMonitoringService } from '../db-mysql/application/services/SchemaMonitoring.service';
import { PasswordEncryptionService } from '../db-mysql/application/services/PasswordEncryption.service';
import { MySQLMetricsRepository } from '../db-mysql/infrastructure/persistence/repositories/MySQLMetricsRepository';
import { DatabaseInstanceRepository } from '../db-mysql/infrastructure/persistence/repositories/DatabaseInstanceRepository';
import { GetInstanceQuery } from '../db-mysql/application/queries/GetInstance.query';
import { ListInstancesQuery } from '../db-mysql/application/queries/ListInstances.query';
import { RegisterInstanceCommand } from '../db-mysql/application/commands/RegisterInstance.command';
import { UpdateInstanceCommand } from '../db-mysql/application/commands/UpdateInstance.command';
import { DeregisterInstanceCommand } from '../db-mysql/application/commands/DeregisterInstance.command';

jest.mock('uuid', () => ({
  v4: jest.fn(() => 'a1b2c3d4-e5f6-7890-abcd-ef1234567890'),
}));

const ORG_ID = 'a0000000-0000-0000-0000-000000000001';
const INSTANCE_ID = '123e4567-e89b-12d3-a456-426614174001';

const mockMariaDBMetricsService = {
  getAriaMetrics: jest.fn(),
  getColumnStoreMetrics: jest.fn(),
  getQueryCacheMetrics: jest.fn(),
  getSpiderMetrics: jest.fn(),
  getThreadPoolMetrics: jest.fn(),
  getReplicationChannels: jest.fn(),
};

const mockPerconaMetricsService = {
  getAuditMetrics: jest.fn(),
  getPXCStatus: jest.fn(),
  getThreadPoolMetrics: jest.fn(),
  getQueryResponseTime: jest.fn(),
  getXtraBackupMetrics: jest.fn(),
};

const mockMySQLMetricsService = {
  getMetrics: jest.fn(),
  getMetricsSummary: jest.fn(),
  getAggregateStats: jest.fn(),
};

const mockPerconaUserStatsService = {
  getUserStats: jest.fn(),
};

const mockMariaDBUserStatsService = {
  getUserStats: jest.fn(),
};

const mockQueryAnalyticsService = {
  listDigests: jest.fn(),
  getDigestDetail: jest.fn(),
};

const mockSchemaMonitoringService = {
  getSchemaOverview: jest.fn(),
  getTableDetails: jest.fn(),
};

const mockMySQLMetricsRepo = {
  getLatestMetrics: jest.fn(),
  getMetricsSummary: jest.fn(),
  getSlowQueries: jest.fn(),
  getQueryDigests: jest.fn(),
  getQueryDigestDetail: jest.fn(),
};

const mockInstanceRepo = {
  findById: jest.fn(),
  findAll: jest.fn(),
  findByOrganization: jest.fn(),
  save: jest.fn(),
  softDelete: jest.fn(),
  updateLastSeen: jest.fn(),
  updateStatus: jest.fn(),
};

describe('GetAriaMetricsHandler', () => {
  let handler: GetAriaMetricsHandler;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetAriaMetricsHandler,
        { provide: MariaDBMetricsService, useValue: mockMariaDBMetricsService },
      ],
    }).compile();
    handler = module.get<GetAriaMetricsHandler>(GetAriaMetricsHandler);
  });

  it('should be defined', () => {
    expect(handler).toBeDefined();
  });

  it('should call mariaDBMetricsService.getAriaMetrics with correct params', async () => {
    const expected = { pagecacheHitRatio: 0.95, blocksUsed: 100 };
    mockMariaDBMetricsService.getAriaMetrics.mockResolvedValue(expected);
    const from = new Date('2025-01-01T00:00:00Z');
    const to = new Date('2025-01-01T01:00:00Z');

    const result = await handler.execute({
      instanceId: INSTANCE_ID,
      organizationId: ORG_ID,
      from,
      to,
    });

    expect(mockMariaDBMetricsService.getAriaMetrics).toHaveBeenCalledWith(
      INSTANCE_ID, ORG_ID, from, to, 60,
    );
    expect(result).toEqual(expected);
  });

  it('should propagate service errors', async () => {
    mockMariaDBMetricsService.getAriaMetrics.mockRejectedValue(new Error('CH error'));
    await expect(handler.execute({
      instanceId: INSTANCE_ID,
      organizationId: ORG_ID,
      from: new Date(),
      to: new Date(),
    })).rejects.toThrow('CH error');
  });
});

describe('GetAuditMetricsHandler', () => {
  let handler: GetAuditMetricsHandler;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetAuditMetricsHandler,
        { provide: PerconaMetricsService, useValue: mockPerconaMetricsService },
      ],
    }).compile();
    handler = module.get<GetAuditMetricsHandler>(GetAuditMetricsHandler);
  });

  it('should be defined', () => {
    expect(handler).toBeDefined();
  });

  it('should call perconaMetricsService.getAuditMetrics with correct params', async () => {
    const expected = { events: 500, eventsLost: 0 };
    mockPerconaMetricsService.getAuditMetrics.mockResolvedValue(expected);
    const from = new Date('2025-01-01T00:00:00Z');
    const to = new Date('2025-01-01T01:00:00Z');

    const result = await handler.execute({
      instanceId: INSTANCE_ID,
      organizationId: ORG_ID,
      from,
      to,
    });

    expect(mockPerconaMetricsService.getAuditMetrics).toHaveBeenCalledWith(
      INSTANCE_ID, ORG_ID, from, to, 60,
    );
    expect(result).toEqual(expected);
  });

  it('should propagate service errors', async () => {
    mockPerconaMetricsService.getAuditMetrics.mockRejectedValue(new Error('audit fail'));
    await expect(handler.execute({
      instanceId: INSTANCE_ID,
      organizationId: ORG_ID,
      from: new Date(),
      to: new Date(),
    })).rejects.toThrow('audit fail');
  });
});

describe('GetColumnStoreMetricsHandler', () => {
  let handler: GetColumnStoreMetricsHandler;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetColumnStoreMetricsHandler,
        { provide: MariaDBMetricsService, useValue: mockMariaDBMetricsService },
      ],
    }).compile();
    handler = module.get<GetColumnStoreMetricsHandler>(GetColumnStoreMetricsHandler);
  });

  it('should be defined', () => {
    expect(handler).toBeDefined();
  });

  it('should call mariaDBMetricsService.getColumnStoreMetrics with correct params', async () => {
    const expected = { extentTotal: 1000, extentUsed: 500 };
    mockMariaDBMetricsService.getColumnStoreMetrics.mockResolvedValue(expected);
    const from = new Date('2025-01-01T00:00:00Z');
    const to = new Date('2025-01-01T01:00:00Z');

    const result = await handler.execute({
      instanceId: INSTANCE_ID,
      organizationId: ORG_ID,
      from,
      to,
    });

    expect(mockMariaDBMetricsService.getColumnStoreMetrics).toHaveBeenCalledWith(
      INSTANCE_ID, ORG_ID, from, to, 60,
    );
    expect(result).toEqual(expected);
  });

  it('should propagate service errors', async () => {
    mockMariaDBMetricsService.getColumnStoreMetrics.mockRejectedValue(new Error('cs fail'));
    await expect(handler.execute({
      instanceId: INSTANCE_ID,
      organizationId: ORG_ID,
      from: new Date(),
      to: new Date(),
    })).rejects.toThrow('cs fail');
  });
});

describe('GetInstanceMetricsHandler', () => {
  let handler: GetInstanceMetricsHandler;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetInstanceMetricsHandler,
        { provide: MySQLMetricsService, useValue: mockMySQLMetricsService },
      ],
    }).compile();
    handler = module.get<GetInstanceMetricsHandler>(GetInstanceMetricsHandler);
  });

  it('should be defined', () => {
    expect(handler).toBeDefined();
  });

  it('should call metricsService.getMetrics with all query params', async () => {
    const expected = [{ metricName: 'qps', data: [] }];
    mockMySQLMetricsService.getMetrics.mockResolvedValue(expected);

    const result = await handler.execute({
      instanceId: INSTANCE_ID,
      metricNames: ['db.mysql.qps'],
      from: '2025-01-01T00:00:00Z',
      to: '2025-01-01T01:00:00Z',
      step: '60',
      timezone: 'UTC',
      organizationId: ORG_ID,
    });

    expect(mockMySQLMetricsService.getMetrics).toHaveBeenCalledWith(
      INSTANCE_ID, ['db.mysql.qps'], '2025-01-01T00:00:00Z', '2025-01-01T01:00:00Z', '60', 'UTC',
    );
    expect(result).toEqual(expected);
  });

  it('should work without timezone', async () => {
    mockMySQLMetricsService.getMetrics.mockResolvedValue([]);
    await handler.execute({
      instanceId: INSTANCE_ID,
      metricNames: ['db.mysql.qps'],
      from: '2025-01-01',
      to: '2025-01-02',
      step: '120',
      timezone: undefined,
      organizationId: ORG_ID,
    });
    expect(mockMySQLMetricsService.getMetrics).toHaveBeenCalledWith(
      INSTANCE_ID, ['db.mysql.qps'], '2025-01-01', '2025-01-02', '120', undefined,
    );
  });
});

describe('GetInstanceMetricsSummaryHandler', () => {
  let handler: GetInstanceMetricsSummaryHandler;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetInstanceMetricsSummaryHandler,
        { provide: MySQLMetricsService, useValue: mockMySQLMetricsService },
      ],
    }).compile();
    handler = module.get<GetInstanceMetricsSummaryHandler>(GetInstanceMetricsSummaryHandler);
  });

  it('should be defined', () => {
    expect(handler).toBeDefined();
  });

  it('should call metricsService.getMetricsSummary with instanceId', async () => {
    const expected = [{ name: 'qps', value: 100 }];
    mockMySQLMetricsService.getMetricsSummary.mockResolvedValue(expected);

    const result = await handler.execute({ instanceId: INSTANCE_ID, organizationId: ORG_ID });

    expect(mockMySQLMetricsService.getMetricsSummary).toHaveBeenCalledWith(INSTANCE_ID);
    expect(result).toEqual(expected);
  });
});

describe('GetInstanceStatsHandler', () => {
  let handler: GetInstanceStatsHandler;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetInstanceStatsHandler,
        { provide: MySQLMetricsService, useValue: mockMySQLMetricsService },
      ],
    }).compile();
    handler = module.get<GetInstanceStatsHandler>(GetInstanceStatsHandler);
  });

  it('should be defined', () => {
    expect(handler).toBeDefined();
  });

  it('should call metricsService.getAggregateStats with organizationId', async () => {
    const expected = { totalInstances: 5, healthy: 4 };
    mockMySQLMetricsService.getAggregateStats.mockResolvedValue(expected);

    const result = await handler.execute({ organizationId: ORG_ID });

    expect(mockMySQLMetricsService.getAggregateStats).toHaveBeenCalledWith(ORG_ID);
    expect(result).toEqual(expected);
  });
});

describe('GetPXCStatusHandler', () => {
  let handler: GetPXCStatusHandler;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetPXCStatusHandler,
        { provide: PerconaMetricsService, useValue: mockPerconaMetricsService },
      ],
    }).compile();
    handler = module.get<GetPXCStatusHandler>(GetPXCStatusHandler);
  });

  it('should be defined', () => {
    expect(handler).toBeDefined();
  });

  it('should call perconaMetricsService.getPXCStatus with correct params', async () => {
    const expected = { clusterHealth: 1, writeThroughput: 500 };
    mockPerconaMetricsService.getPXCStatus.mockResolvedValue(expected);
    const from = new Date('2025-01-01T00:00:00Z');
    const to = new Date('2025-01-01T01:00:00Z');

    const result = await handler.execute({
      instanceId: INSTANCE_ID,
      organizationId: ORG_ID,
      from,
      to,
    });

    expect(mockPerconaMetricsService.getPXCStatus).toHaveBeenCalledWith(
      INSTANCE_ID, ORG_ID, from, to, 60,
    );
    expect(result).toEqual(expected);
  });

  it('should propagate service errors', async () => {
    mockPerconaMetricsService.getPXCStatus.mockRejectedValue(new Error('pxc err'));
    await expect(handler.execute({
      instanceId: INSTANCE_ID,
      organizationId: ORG_ID,
      from: new Date(),
      to: new Date(),
    })).rejects.toThrow('pxc err');
  });
});

describe('GetPerconaThreadPoolHandler', () => {
  let handler: GetPerconaThreadPoolHandler;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetPerconaThreadPoolHandler,
        { provide: PerconaMetricsService, useValue: mockPerconaMetricsService },
      ],
    }).compile();
    handler = module.get<GetPerconaThreadPoolHandler>(GetPerconaThreadPoolHandler);
  });

  it('should be defined', () => {
    expect(handler).toBeDefined();
  });

  it('should call perconaMetricsService.getThreadPoolMetrics with correct params', async () => {
    const expected = { threads: 16, activeThreads: 8 };
    mockPerconaMetricsService.getThreadPoolMetrics.mockResolvedValue(expected);
    const from = new Date('2025-01-01T00:00:00Z');
    const to = new Date('2025-01-01T01:00:00Z');

    const result = await handler.execute({
      instanceId: INSTANCE_ID,
      organizationId: ORG_ID,
      from,
      to,
    });

    expect(mockPerconaMetricsService.getThreadPoolMetrics).toHaveBeenCalledWith(
      INSTANCE_ID, ORG_ID, from, to, 60,
    );
    expect(result).toEqual(expected);
  });
});

describe('GetPerconaUserStatsHandler', () => {
  let handler: GetPerconaUserStatsHandler;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetPerconaUserStatsHandler,
        { provide: PerconaUserStatsService, useValue: mockPerconaUserStatsService },
      ],
    }).compile();
    handler = module.get<GetPerconaUserStatsHandler>(GetPerconaUserStatsHandler);
  });

  it('should be defined', () => {
    expect(handler).toBeDefined();
  });

  it('should call perconaUserStatsService.getUserStats with all params', async () => {
    const expected = { users: [{ user: 'admin', cpuTime: 100 }], pagination: { total: 1, page: 1, pageSize: 10 } };
    mockPerconaUserStatsService.getUserStats.mockResolvedValue(expected);
    const from = new Date('2025-01-01T00:00:00Z');
    const to = new Date('2025-01-01T01:00:00Z');

    const result = await handler.execute({
      instanceId: INSTANCE_ID,
      organizationId: ORG_ID,
      from,
      to,
      sortBy: 'cpu_time',
      order: 'DESC',
      page: 1,
      pageSize: 10,
    });

    expect(mockPerconaUserStatsService.getUserStats).toHaveBeenCalledWith(
      INSTANCE_ID, ORG_ID, from, to, 'cpu_time', 'DESC', 1, 10,
    );
    expect(result).toEqual(expected);
  });

  it('should work with default-like params', async () => {
    mockPerconaUserStatsService.getUserStats.mockResolvedValue({ users: [], pagination: { total: 0, page: 2, pageSize: 5 } });
    const from = new Date();
    const to = new Date();

    const result = await handler.execute({
      instanceId: INSTANCE_ID,
      organizationId: ORG_ID,
      from,
      to,
      sortBy: 'rows_read',
      order: 'ASC',
      page: 2,
      pageSize: 5,
    });

    expect(mockPerconaUserStatsService.getUserStats).toHaveBeenCalledWith(
      INSTANCE_ID, ORG_ID, from, to, 'rows_read', 'ASC', 2, 5,
    );
  });
});

describe('GetQueryCacheMetricsHandler', () => {
  let handler: GetQueryCacheMetricsHandler;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetQueryCacheMetricsHandler,
        { provide: MariaDBMetricsService, useValue: mockMariaDBMetricsService },
      ],
    }).compile();
    handler = module.get<GetQueryCacheMetricsHandler>(GetQueryCacheMetricsHandler);
  });

  it('should be defined', () => {
    expect(handler).toBeDefined();
  });

  it('should call mariaDBMetricsService.getQueryCacheMetrics with correct params', async () => {
    const expected = { hitRatio: 0.85, fragmentation: 0.1 };
    mockMariaDBMetricsService.getQueryCacheMetrics.mockResolvedValue(expected);
    const from = new Date('2025-01-01T00:00:00Z');
    const to = new Date('2025-01-01T01:00:00Z');

    const result = await handler.execute({
      instanceId: INSTANCE_ID,
      organizationId: ORG_ID,
      from,
      to,
    });

    expect(mockMariaDBMetricsService.getQueryCacheMetrics).toHaveBeenCalledWith(
      INSTANCE_ID, ORG_ID, from, to, 60,
    );
    expect(result).toEqual(expected);
  });

  it('should propagate service errors', async () => {
    mockMariaDBMetricsService.getQueryCacheMetrics.mockRejectedValue(new Error('qc fail'));
    await expect(handler.execute({
      instanceId: INSTANCE_ID,
      organizationId: ORG_ID,
      from: new Date(),
      to: new Date(),
    })).rejects.toThrow('qc fail');
  });
});

describe('GetQueryDigestDetailHandler', () => {
  let handler: GetQueryDigestDetailHandler;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetQueryDigestDetailHandler,
        { provide: QueryAnalyticsService, useValue: mockQueryAnalyticsService },
      ],
    }).compile();
    handler = module.get<GetQueryDigestDetailHandler>(GetQueryDigestDetailHandler);
  });

  it('should be defined', () => {
    expect(handler).toBeDefined();
  });

  it('should call analyticsService.getDigestDetail with correct params', async () => {
    const expected = { digest: 'abc123', queryText: 'SELECT 1' };
    mockQueryAnalyticsService.getDigestDetail.mockResolvedValue(expected);

    const result = await handler.execute({
      instanceId: INSTANCE_ID,
      digest: 'abc123',
      from: '2025-01-01',
      to: '2025-01-02',
      organizationId: ORG_ID,
    });

    expect(mockQueryAnalyticsService.getDigestDetail).toHaveBeenCalledWith(
      INSTANCE_ID, 'abc123', '2025-01-01', '2025-01-02',
    );
    expect(result).toEqual(expected);
  });

  it('should return null when digest not found', async () => {
    mockQueryAnalyticsService.getDigestDetail.mockResolvedValue(null);

    const result = await handler.execute({
      instanceId: INSTANCE_ID,
      digest: 'nonexistent',
      from: '2025-01-01',
      to: '2025-01-02',
      organizationId: ORG_ID,
    });

    expect(result).toBeNull();
  });
});

describe('GetQueryResponseTimeHandler', () => {
  let handler: GetQueryResponseTimeHandler;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetQueryResponseTimeHandler,
        { provide: PerconaMetricsService, useValue: mockPerconaMetricsService },
      ],
    }).compile();
    handler = module.get<GetQueryResponseTimeHandler>(GetQueryResponseTimeHandler);
  });

  it('should be defined', () => {
    expect(handler).toBeDefined();
  });

  it('should call perconaMetricsService.getQueryResponseTime with correct params', async () => {
    const expected = { p50: 0.005, p95: 0.05, p99: 0.1 };
    mockPerconaMetricsService.getQueryResponseTime.mockResolvedValue(expected);
    const from = new Date('2025-01-01T00:00:00Z');
    const to = new Date('2025-01-01T01:00:00Z');

    const result = await handler.execute({
      instanceId: INSTANCE_ID,
      organizationId: ORG_ID,
      from,
      to,
    });

    expect(mockPerconaMetricsService.getQueryResponseTime).toHaveBeenCalledWith(
      INSTANCE_ID, ORG_ID, from, to, 60,
    );
    expect(result).toEqual(expected);
  });
});

describe('GetReplicationChannelsHandler', () => {
  let handler: GetReplicationChannelsHandler;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetReplicationChannelsHandler,
        { provide: MariaDBMetricsService, useValue: mockMariaDBMetricsService },
      ],
    }).compile();
    handler = module.get<GetReplicationChannelsHandler>(GetReplicationChannelsHandler);
  });

  it('should be defined', () => {
    expect(handler).toBeDefined();
  });

  it('should return placeholder response', async () => {
    const result = await handler.execute({
      instanceId: INSTANCE_ID,
      organizationId: ORG_ID,
      from: new Date(),
      to: new Date(),
    });

    expect(result).toEqual({
      channels: [],
      total: 0,
      healthyChannels: 0,
      unhealthyChannels: 0,
      maxLagSeconds: 0,
      hasErrors: false,
    });
  });

  it('should return same placeholder regardless of input', async () => {
    const result = await handler.execute({
      instanceId: 'other-id',
      organizationId: 'other-org',
      from: new Date('2020-01-01'),
      to: new Date('2030-01-01'),
    });

    expect(result.channels).toEqual([]);
    expect(result.hasErrors).toBe(false);
  });
});

describe('GetReplicationStatusHandler', () => {
  let handler: GetReplicationStatusHandler;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetReplicationStatusHandler,
        { provide: MySQLMetricsRepository, useValue: mockMySQLMetricsRepo },
      ],
    }).compile();
    handler = module.get<GetReplicationStatusHandler>(GetReplicationStatusHandler);
  });

  it('should be defined', () => {
    expect(handler).toBeDefined();
  });

  it('should call metricsRepo.getLatestMetrics with replication metric names', async () => {
    const mockMetrics = [
      { name: 'db.mysql.replication.lag_seconds', value: 0.5 },
      { name: 'db.mysql.replication.io_running', value: 1 },
    ];
    mockMySQLMetricsRepo.getLatestMetrics.mockResolvedValue(mockMetrics);

    const result = await handler.execute({ instanceId: INSTANCE_ID, organizationId: ORG_ID });

    expect(mockMySQLMetricsRepo.getLatestMetrics).toHaveBeenCalledWith(INSTANCE_ID, [
      'db.mysql.replication.lag_seconds',
      'db.mysql.replication.io_running',
      'db.mysql.replication.sql_running',
      'db.mysql.replication.relay_log_space',
      'db.mysql.replication.retried_transactions',
    ]);
    expect(result).toEqual({ instanceId: INSTANCE_ID, metrics: mockMetrics });
  });

  it('should return instanceId with empty metrics', async () => {
    mockMySQLMetricsRepo.getLatestMetrics.mockResolvedValue([]);

    const result = await handler.execute({ instanceId: INSTANCE_ID, organizationId: ORG_ID });

    expect(result.instanceId).toBe(INSTANCE_ID);
    expect(result.metrics).toEqual([]);
  });
});

describe('GetSchemaOverviewHandler', () => {
  let handler: GetSchemaOverviewHandler;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetSchemaOverviewHandler,
        { provide: SchemaMonitoringService, useValue: mockSchemaMonitoringService },
      ],
    }).compile();
    handler = module.get<GetSchemaOverviewHandler>(GetSchemaOverviewHandler);
  });

  it('should be defined', () => {
    expect(handler).toBeDefined();
  });

  it('should call schemaService.getSchemaOverview with instanceId', async () => {
    const expected = { databases: 3, tables: 50, totalSize: '10GB' };
    mockSchemaMonitoringService.getSchemaOverview.mockResolvedValue(expected);

    const result = await handler.execute({ instanceId: INSTANCE_ID, organizationId: ORG_ID });

    expect(mockSchemaMonitoringService.getSchemaOverview).toHaveBeenCalledWith(INSTANCE_ID);
    expect(result).toEqual(expected);
  });
});

describe('GetSlowQueryLogHandler', () => {
  let handler: GetSlowQueryLogHandler;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetSlowQueryLogHandler,
        { provide: MySQLMetricsRepository, useValue: mockMySQLMetricsRepo },
      ],
    }).compile();
    handler = module.get<GetSlowQueryLogHandler>(GetSlowQueryLogHandler);
  });

  it('should be defined', () => {
    expect(handler).toBeDefined();
  });

  it('should call metricsRepo.getSlowQueries with all params', async () => {
    const expected = [{ query: 'SELECT * FROM big_table', duration: 5.2 }];
    mockMySQLMetricsRepo.getSlowQueries.mockResolvedValue(expected);

    const result = await handler.execute({
      instanceId: INSTANCE_ID,
      from: '2025-01-01',
      to: '2025-01-02',
      threshold: 1.0,
      organizationId: ORG_ID,
    });

    expect(mockMySQLMetricsRepo.getSlowQueries).toHaveBeenCalledWith(
      INSTANCE_ID, '2025-01-01', '2025-01-02', 1.0,
    );
    expect(result).toEqual(expected);
  });

  it('should work without threshold', async () => {
    mockMySQLMetricsRepo.getSlowQueries.mockResolvedValue([]);
    await handler.execute({
      instanceId: INSTANCE_ID,
      from: '2025-01-01',
      to: '2025-01-02',
      threshold: undefined,
      organizationId: ORG_ID,
    });
    expect(mockMySQLMetricsRepo.getSlowQueries).toHaveBeenCalledWith(
      INSTANCE_ID, '2025-01-01', '2025-01-02', undefined,
    );
  });
});

describe('GetSpiderMetricsHandler', () => {
  let handler: GetSpiderMetricsHandler;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetSpiderMetricsHandler,
        { provide: MariaDBMetricsService, useValue: mockMariaDBMetricsService },
      ],
    }).compile();
    handler = module.get<GetSpiderMetricsHandler>(GetSpiderMetricsHandler);
  });

  it('should be defined', () => {
    expect(handler).toBeDefined();
  });

  it('should call mariaDBMetricsService.getSpiderMetrics with correct params', async () => {
    const expected = { connPoolUsed: 5, connPoolTotal: 20 };
    mockMariaDBMetricsService.getSpiderMetrics.mockResolvedValue(expected);
    const from = new Date('2025-01-01T00:00:00Z');
    const to = new Date('2025-01-01T01:00:00Z');

    const result = await handler.execute({
      instanceId: INSTANCE_ID,
      organizationId: ORG_ID,
      from,
      to,
    });

    expect(mockMariaDBMetricsService.getSpiderMetrics).toHaveBeenCalledWith(
      INSTANCE_ID, ORG_ID, from, to, 60,
    );
    expect(result).toEqual(expected);
  });

  it('should propagate service errors', async () => {
    mockMariaDBMetricsService.getSpiderMetrics.mockRejectedValue(new Error('spider err'));
    await expect(handler.execute({
      instanceId: INSTANCE_ID,
      organizationId: ORG_ID,
      from: new Date(),
      to: new Date(),
    })).rejects.toThrow('spider err');
  });
});

describe('GetTableDetailsHandler', () => {
  let handler: GetTableDetailsHandler;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetTableDetailsHandler,
        { provide: SchemaMonitoringService, useValue: mockSchemaMonitoringService },
      ],
    }).compile();
    handler = module.get<GetTableDetailsHandler>(GetTableDetailsHandler);
  });

  it('should be defined', () => {
    expect(handler).toBeDefined();
  });

  it('should call schemaService.getTableDetails with instanceId, database, table', async () => {
    const expected = { name: 'users', rows: 10000, size: '50MB' };
    mockSchemaMonitoringService.getTableDetails.mockResolvedValue(expected);

    const result = await handler.execute({
      instanceId: INSTANCE_ID,
      database: 'app_db',
      table: 'users',
      organizationId: ORG_ID,
    });

    expect(mockSchemaMonitoringService.getTableDetails).toHaveBeenCalledWith(
      INSTANCE_ID, 'app_db', 'users',
    );
    expect(result).toEqual(expected);
  });

  it('should handle different database/table combos', async () => {
    mockSchemaMonitoringService.getTableDetails.mockResolvedValue({});
    await handler.execute({ instanceId: INSTANCE_ID, database: 'other_db', table: 'orders', organizationId: ORG_ID });
    expect(mockSchemaMonitoringService.getTableDetails).toHaveBeenCalledWith(
      INSTANCE_ID, 'other_db', 'orders',
    );
  });
});

describe('GetThreadPoolMetricsHandler', () => {
  let handler: GetThreadPoolMetricsHandler;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetThreadPoolMetricsHandler,
        { provide: MariaDBMetricsService, useValue: mockMariaDBMetricsService },
      ],
    }).compile();
    handler = module.get<GetThreadPoolMetricsHandler>(GetThreadPoolMetricsHandler);
  });

  it('should be defined', () => {
    expect(handler).toBeDefined();
  });

  it('should call mariaDBMetricsService.getThreadPoolMetrics with correct params', async () => {
    const expected = { threads: 8, activeThreads: 3, utilization: 0.375 };
    mockMariaDBMetricsService.getThreadPoolMetrics.mockResolvedValue(expected);
    const from = new Date('2025-01-01T00:00:00Z');
    const to = new Date('2025-01-01T01:00:00Z');

    const result = await handler.execute({
      instanceId: INSTANCE_ID,
      organizationId: ORG_ID,
      from,
      to,
    });

    expect(mockMariaDBMetricsService.getThreadPoolMetrics).toHaveBeenCalledWith(
      INSTANCE_ID, ORG_ID, from, to, 60,
    );
    expect(result).toEqual(expected);
  });

  it('should propagate service errors', async () => {
    mockMariaDBMetricsService.getThreadPoolMetrics.mockRejectedValue(new Error('tp err'));
    await expect(handler.execute({
      instanceId: INSTANCE_ID,
      organizationId: ORG_ID,
      from: new Date(),
      to: new Date(),
    })).rejects.toThrow('tp err');
  });
});

describe('GetUserStatsHandler', () => {
  let handler: GetUserStatsHandler;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetUserStatsHandler,
        { provide: MariaDBUserStatsService, useValue: mockMariaDBUserStatsService },
      ],
    }).compile();
    handler = module.get<GetUserStatsHandler>(GetUserStatsHandler);
  });

  it('should be defined', () => {
    expect(handler).toBeDefined();
  });

  it('should call mariaDBUserStatsService.getUserStats with all params', async () => {
    const expected = { users: [{ user: 'root', cpuTime: 200 }], pagination: { total: 1, page: 1, pageSize: 20 } };
    mockMariaDBUserStatsService.getUserStats.mockResolvedValue(expected);
    const from = new Date('2025-01-01T00:00:00Z');
    const to = new Date('2025-01-01T01:00:00Z');

    const result = await handler.execute({
      instanceId: INSTANCE_ID,
      organizationId: ORG_ID,
      from,
      to,
      sortBy: 'cpu_time',
      order: 'DESC',
      page: 1,
      pageSize: 20,
    });

    expect(mockMariaDBUserStatsService.getUserStats).toHaveBeenCalledWith(
      INSTANCE_ID, ORG_ID, from, to, 'cpu_time', 'DESC', 1, 20,
    );
    expect(result).toEqual(expected);
  });

  it('should pass through different sort and order params', async () => {
    mockMariaDBUserStatsService.getUserStats.mockResolvedValue({ users: [], pagination: { total: 0, page: 3, pageSize: 5 } });
    const from = new Date();
    const to = new Date();

    await handler.execute({
      instanceId: INSTANCE_ID,
      organizationId: ORG_ID,
      from,
      to,
      sortBy: 'rows_read',
      order: 'ASC',
      page: 3,
      pageSize: 5,
    });

    expect(mockMariaDBUserStatsService.getUserStats).toHaveBeenCalledWith(
      INSTANCE_ID, ORG_ID, from, to, 'rows_read', 'ASC', 3, 5,
    );
  });
});

describe('GetXtraBackupMetricsHandler', () => {
  let handler: GetXtraBackupMetricsHandler;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetXtraBackupMetricsHandler,
        { provide: PerconaMetricsService, useValue: mockPerconaMetricsService },
      ],
    }).compile();
    handler = module.get<GetXtraBackupMetricsHandler>(GetXtraBackupMetricsHandler);
  });

  it('should be defined', () => {
    expect(handler).toBeDefined();
  });

  it('should call perconaMetricsService.getXtraBackupMetrics with correct params', async () => {
    const expected = { changedPages: 500, oldestLsn: 12345 };
    mockPerconaMetricsService.getXtraBackupMetrics.mockResolvedValue(expected);
    const from = new Date('2025-01-01T00:00:00Z');
    const to = new Date('2025-01-01T01:00:00Z');

    const result = await handler.execute({
      instanceId: INSTANCE_ID,
      organizationId: ORG_ID,
      from,
      to,
    });

    expect(mockPerconaMetricsService.getXtraBackupMetrics).toHaveBeenCalledWith(
      INSTANCE_ID, ORG_ID, from, to, 60,
    );
    expect(result).toEqual(expected);
  });

  it('should propagate service errors', async () => {
    mockPerconaMetricsService.getXtraBackupMetrics.mockRejectedValue(new Error('xb err'));
    await expect(handler.execute({
      instanceId: INSTANCE_ID,
      organizationId: ORG_ID,
      from: new Date(),
      to: new Date(),
    })).rejects.toThrow('xb err');
  });
});

describe('ListQueryDigestsHandler', () => {
  let handler: ListQueryDigestsHandler;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ListQueryDigestsHandler,
        { provide: QueryAnalyticsService, useValue: mockQueryAnalyticsService },
      ],
    }).compile();
    handler = module.get<ListQueryDigestsHandler>(ListQueryDigestsHandler);
  });

  it('should be defined', () => {
    expect(handler).toBeDefined();
  });

  it('should call analyticsService.listDigests with all params', async () => {
    const expected = { rows: [{ digest: 'abc' }], total: 1 };
    mockQueryAnalyticsService.listDigests.mockResolvedValue(expected);

    const result = await handler.execute({
      instanceId: INSTANCE_ID,
      from: '2025-01-01',
      to: '2025-01-02',
      sort: 'avg_time',
      order: 'DESC',
      schema: 'app_db',
      page: 1,
      pageSize: 20,
      organizationId: ORG_ID,
    });

    expect(mockQueryAnalyticsService.listDigests).toHaveBeenCalledWith(
      INSTANCE_ID, '2025-01-01', '2025-01-02', 'avg_time', 'DESC', 'app_db', 1, 20,
    );
    expect(result).toEqual(expected);
  });

  it('should work without optional params', async () => {
    mockQueryAnalyticsService.listDigests.mockResolvedValue({ rows: [], total: 0 });

    const result = await handler.execute({
      instanceId: INSTANCE_ID,
      from: '2025-01-01',
      to: '2025-01-02',
      sort: 'count',
      order: 'ASC',
      schema: undefined,
      page: undefined,
      pageSize: undefined,
      organizationId: ORG_ID,
    });

    expect(mockQueryAnalyticsService.listDigests).toHaveBeenCalledWith(
      INSTANCE_ID, '2025-01-01', '2025-01-02', 'count', 'ASC', undefined, undefined, undefined,
    );
  });
});

const mockEncryptionService = {
  encrypt: jest.fn().mockReturnValue('encrypted-password'),
  decrypt: jest.fn().mockReturnValue('decrypted-password'),
};

describe('GetInstanceHandler', () => {
  let handler: GetInstanceHandler;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetInstanceHandler,
        { provide: DatabaseInstanceRepository, useValue: mockInstanceRepo },
      ],
    }).compile();

    handler = module.get<GetInstanceHandler>(GetInstanceHandler);
  });

  it('should be defined', () => {
    expect(handler).toBeDefined();
  });

  it('should call repo.findById with query params', async () => {
    const mockInstance = { id: INSTANCE_ID, name: 'test-db' };
    mockInstanceRepo.findById.mockResolvedValue(mockInstance);

    const query = new GetInstanceQuery(INSTANCE_ID, ORG_ID);
    const result = await handler.execute(query);

    expect(mockInstanceRepo.findById).toHaveBeenCalledWith(INSTANCE_ID, ORG_ID);
    expect(result).toEqual(mockInstance);
  });

  it('should return null when instance not found', async () => {
    mockInstanceRepo.findById.mockResolvedValue(null);

    const query = new GetInstanceQuery(INSTANCE_ID, ORG_ID);
    const result = await handler.execute(query);

    expect(result).toBeNull();
  });
});

describe('ListInstancesHandler', () => {
  let handler: ListInstancesHandler;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ListInstancesHandler,
        { provide: DatabaseInstanceRepository, useValue: mockInstanceRepo },
      ],
    }).compile();

    handler = module.get<ListInstancesHandler>(ListInstancesHandler);
  });

  it('should be defined', () => {
    expect(handler).toBeDefined();
  });

  it('should call repo.findAll with query filters', async () => {
    const mockResult = { instances: [{ id: INSTANCE_ID }], total: 1 };
    mockInstanceRepo.findAll.mockResolvedValue(mockResult);

    const query = new ListInstancesQuery(ORG_ID, 'online', 'mysql', 'prod', 1, 20);
    const result = await handler.execute(query);

    expect(mockInstanceRepo.findAll).toHaveBeenCalledWith(ORG_ID, {
      status: 'online',
      type: 'mysql',
      search: 'prod',
      page: 1,
      pageSize: 20,
    });
    expect(result).toEqual(mockResult);
  });

  it('should call repo.findAll with undefined filters', async () => {
    const mockResult = { instances: [], total: 0 };
    mockInstanceRepo.findAll.mockResolvedValue(mockResult);

    const query = new ListInstancesQuery(ORG_ID);
    const result = await handler.execute(query);

    expect(mockInstanceRepo.findAll).toHaveBeenCalledWith(ORG_ID, {
      status: undefined,
      type: undefined,
      search: undefined,
      page: undefined,
      pageSize: undefined,
    });
    expect(result).toEqual(mockResult);
  });

  it('should return empty list when no instances exist', async () => {
    mockInstanceRepo.findAll.mockResolvedValue({ instances: [], total: 0 });

    const query = new ListInstancesQuery(ORG_ID);
    const result = await handler.execute(query);

    expect(result.instances).toEqual([]);
    expect(result.total).toBe(0);
  });
});

describe('RegisterInstanceHandler', () => {
  let handler: RegisterInstanceHandler;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RegisterInstanceHandler,
        { provide: DatabaseInstanceRepository, useValue: mockInstanceRepo },
        { provide: PasswordEncryptionService, useValue: mockEncryptionService },
      ],
    }).compile();

    handler = module.get<RegisterInstanceHandler>(RegisterInstanceHandler);
  });

  it('should be defined', () => {
    expect(handler).toBeDefined();
  });

  it('should create and save an instance', async () => {
    const savedInstance = { id: expect.any(String), name: 'test-db' };
    mockInstanceRepo.save.mockImplementation((instance) => Promise.resolve(instance));

    const cmd = new RegisterInstanceCommand(
      'test-db',
      'Test DB',
      'mysql',
      'db.example.com',
      3306,
      'admin',
      'secret',
      true,
      'app_db',
      { env: 'prod' },
      30,
      true,
      true,
      ['app_db'],
      ['mysql'],
      ORG_ID,
      undefined,
      undefined,
    );

    const result = await handler.execute(cmd);

    expect(mockInstanceRepo.save).toHaveBeenCalledWith(expect.any(Object));
    expect(result).toBeDefined();
    expect(result.name).toBe('test-db');
  });

  it('should create instance with correct properties', async () => {
    mockInstanceRepo.save.mockImplementation((instance) => Promise.resolve(instance));

    const cmd = new RegisterInstanceCommand(
      'mariadb-prod',
      'MariaDB Production',
      'mariadb',
      'mariadb.internal',
      3307,
      'root',
      'password123',
      false,
      undefined,
      {},
      15,
      false,
      false,
      [],
      [],
      ORG_ID,
      'ws-001',
      'tenant-001',
    );

    const result = await handler.execute(cmd);

    expect(result.name).toBe('mariadb-prod');
    expect(result.displayName).toBe('MariaDB Production');
    expect(result.username).toBe('root');
    expect(result.organizationId).toBe(ORG_ID);
    expect(result.workspaceId).toBe('ws-001');
    expect(result.tenantId).toBe('tenant-001');
  });

  it('should create instance with all database types', async () => {
    mockInstanceRepo.save.mockImplementation((instance) => Promise.resolve(instance));

    const types = ['mysql', 'mariadb', 'percona'];
    for (const type of types) {
      const cmd = new RegisterInstanceCommand(
        `${type}-instance`,
        `${type} Instance`,
        type,
        `${type}.db.example.com`,
        3306,
        'admin',
        'secret',
        false,
        undefined,
        {},
        15,
        true,
        true,
        [],
        [],
        ORG_ID,
        undefined,
        undefined,
      );

      const result = await handler.execute(cmd);
      expect(result).toBeDefined();
      expect(result.name).toBe(`${type}-instance`);
    }
  });
});

describe('UpdateInstanceHandler', () => {
  let handler: UpdateInstanceHandler;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UpdateInstanceHandler,
        { provide: DatabaseInstanceRepository, useValue: mockInstanceRepo },
      ],
    }).compile();

    handler = module.get<UpdateInstanceHandler>(UpdateInstanceHandler);
  });

  it('should be defined', () => {
    expect(handler).toBeDefined();
  });

  it('should find, update, and save an instance', async () => {
    const existingInstance = {
      id: INSTANCE_ID,
      name: 'old-name',
      displayName: 'Old Name',
      update: jest.fn(),
      connectionConfig: { host: 'old-host', port: 3306, tlsEnabled: false, databaseName: undefined },
    };
    mockInstanceRepo.findById.mockResolvedValue(existingInstance);
    mockInstanceRepo.save.mockResolvedValue(existingInstance);

    const cmd = new UpdateInstanceCommand(
      INSTANCE_ID,
      ORG_ID,
      'new-name',
      'New Name',
      'new-host',
      3307,
      'admin',
      'new-password',
      true,
      'app_db',
      { env: 'staging' },
      60,
      false,
      false,
      ['db1'],
      ['db2'],
    );

    await handler.execute(cmd);

    expect(mockInstanceRepo.findById).toHaveBeenCalledWith(INSTANCE_ID, ORG_ID);
    expect(existingInstance.update).toHaveBeenCalledWith({
      name: 'new-name',
      displayName: 'New Name',
      host: 'new-host',
      port: 3307,
      username: 'admin',
      tlsEnabled: true,
      databaseName: 'app_db',
      tags: { env: 'staging' },
      collectionIntervalSeconds: 60,
      queryAnalyticsEnabled: false,
      schemaMonitoringEnabled: false,
      includeDatabases: ['db1'],
      excludeDatabases: ['db2'],
    });
    expect(mockInstanceRepo.save).toHaveBeenCalledWith(existingInstance);
  });

  it('should throw Error when instance not found', async () => {
    mockInstanceRepo.findById.mockResolvedValue(null);

    const cmd = new UpdateInstanceCommand(INSTANCE_ID, ORG_ID, 'new-name');

    await expect(handler.execute(cmd)).rejects.toThrow('Instance not found');
    expect(mockInstanceRepo.save).not.toHaveBeenCalled();
  });

  it('should handle partial update with undefined fields', async () => {
    const existingInstance = {
      id: INSTANCE_ID,
      name: 'existing',
      update: jest.fn(),
      connectionConfig: { host: 'host', port: 3306, tlsEnabled: false, databaseName: undefined },
    };
    mockInstanceRepo.findById.mockResolvedValue(existingInstance);
    mockInstanceRepo.save.mockResolvedValue(existingInstance);

    const cmd = new UpdateInstanceCommand(INSTANCE_ID, ORG_ID);

    await handler.execute(cmd);

    expect(existingInstance.update).toHaveBeenCalledWith({
      name: undefined,
      displayName: undefined,
      host: undefined,
      port: undefined,
      username: undefined,
      password: undefined,
      tlsEnabled: undefined,
      databaseName: undefined,
      tags: undefined,
      collectionIntervalSeconds: undefined,
      queryAnalyticsEnabled: undefined,
      schemaMonitoringEnabled: undefined,
      includeDatabases: undefined,
      excludeDatabases: undefined,
    });
    expect(mockInstanceRepo.save).toHaveBeenCalledWith(existingInstance);
  });
});

describe('DeregisterInstanceHandler', () => {
  let handler: DeregisterInstanceHandler;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DeregisterInstanceHandler,
        { provide: DatabaseInstanceRepository, useValue: mockInstanceRepo },
      ],
    }).compile();

    handler = module.get<DeregisterInstanceHandler>(DeregisterInstanceHandler);
  });

  it('should be defined', () => {
    expect(handler).toBeDefined();
  });

  it('should call repo.softDelete with correct params', async () => {
    mockInstanceRepo.softDelete.mockResolvedValue(undefined);

    const cmd = new DeregisterInstanceCommand(INSTANCE_ID, ORG_ID);
    await handler.execute(cmd);

    expect(mockInstanceRepo.softDelete).toHaveBeenCalledWith(INSTANCE_ID, ORG_ID);
  });

  it('should return void', async () => {
    mockInstanceRepo.softDelete.mockResolvedValue(undefined);

    const cmd = new DeregisterInstanceCommand(INSTANCE_ID, ORG_ID);
    const result = await handler.execute(cmd);

    expect(result).toBeUndefined();
  });
});
