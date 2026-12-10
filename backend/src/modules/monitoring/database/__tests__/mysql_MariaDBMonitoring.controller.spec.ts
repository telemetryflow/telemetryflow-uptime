import { Test, TestingModule } from '@nestjs/testing';
import { QueryBus } from '@nestjs/cqrs';
import { NotFoundException } from '@nestjs/common';
import { MariaDBMonitoringController } from '../db-mysql/presentation/controllers/MariaDBMonitoring.controller';
import { JwtAuthGuard } from '@/modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/modules/auth/guards/permissions.guard';
import { GetInstanceQuery } from '../db-mysql/application/queries/GetInstance.query';
import { GetQueryCacheMetricsQuery } from '../db-mysql/application/queries/GetQueryCacheMetrics.query';
import { GetAriaMetricsQuery } from '../db-mysql/application/queries/GetAriaMetrics.query';
import { GetColumnStoreMetricsQuery } from '../db-mysql/application/queries/GetColumnStoreMetrics.query';
import { GetSpiderMetricsQuery } from '../db-mysql/application/queries/GetSpiderMetrics.query';
import { GetThreadPoolMetricsQuery } from '../db-mysql/application/queries/GetThreadPoolMetrics.query';
import { GetReplicationChannelsQuery } from '../db-mysql/application/queries/GetReplicationChannels.query';
import { GetUserStatsQuery } from '../db-mysql/application/queries/GetUserStats.query';

describe('MariaDBMonitoringController', () => {
  let controller: MariaDBMonitoringController;
  let queryBus: jest.Mocked<QueryBus>;

  const orgId = 'a0000000-0000-0000-0000-000000000001';
  const instanceId = '123e4567-e89b-12d3-a456-426614174001';
  const mockRequest = { user: { organizationId: orgId, userId: 'user-001' } };

  const mariadbInstance = { id: instanceId, flavor: 'mariadb', name: 'test-mariadb' };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MariaDBMonitoringController],
      providers: [
        { provide: QueryBus, useValue: { execute: jest.fn() } },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(PermissionsGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<MariaDBMonitoringController>(MariaDBMonitoringController);
    queryBus = module.get(QueryBus);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  function setupMariaDBVerification(actualResult: any) {
    queryBus.execute
      .mockResolvedValueOnce(mariadbInstance)
      .mockResolvedValueOnce(actualResult);
  }

  describe('verifyMariaDBInstance (via endpoint tests)', () => {
    it('should throw NotFoundException when instance not found', async () => {
      queryBus.execute.mockResolvedValue(null);

      await expect(
        controller.getQueryCacheMetrics(mockRequest, instanceId),
      ).rejects.toThrow(NotFoundException);
    });

    it('should include instance id in not found message', async () => {
      queryBus.execute.mockResolvedValue(null);

      await expect(
        controller.getQueryCacheMetrics(mockRequest, instanceId),
      ).rejects.toThrow(`Instance ${instanceId} not found`);
    });

    it('should throw NotFoundException when flavor is not mariadb', async () => {
      queryBus.execute.mockResolvedValue({ id: instanceId, flavor: 'mysql' });

      await expect(
        controller.getQueryCacheMetrics(mockRequest, instanceId),
      ).rejects.toThrow(NotFoundException);
    });

    it('should include flavor info in wrong-flavor message', async () => {
      queryBus.execute.mockResolvedValue({ id: instanceId, flavor: 'mysql' });

      await expect(
        controller.getQueryCacheMetrics(mockRequest, instanceId),
      ).rejects.toThrow(`Instance ${instanceId} is not a MariaDB instance (flavor: mysql)`);
    });

    it('should throw NotFoundException for percona flavor', async () => {
      queryBus.execute.mockResolvedValue({ id: instanceId, flavor: 'percona' });

      await expect(
        controller.getAriaMetrics(mockRequest, instanceId),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('getQueryCacheMetrics', () => {
    it('should return query cache metrics for a MariaDB instance', async () => {
      const mockMetrics = { hitRatio: 95.5, freeBlocks: 1024 };
      setupMariaDBVerification(mockMetrics);

      const result = await controller.getQueryCacheMetrics(mockRequest, instanceId);

      expect(result).toEqual(mockMetrics);
      expect(queryBus.execute).toHaveBeenCalledTimes(2);
    });

    it('should use provided from/to timestamps', async () => {
      setupMariaDBVerification({});

      await controller.getQueryCacheMetrics(
        mockRequest,
        instanceId,
        '2024-01-01T00:00:00Z',
        '2024-01-02T00:00:00Z',
      );

      const query = queryBus.execute.mock.calls[1][0] as GetQueryCacheMetricsQuery;
      expect(query.from).toEqual(new Date('2024-01-01T00:00:00Z'));
      expect(query.to).toEqual(new Date('2024-01-02T00:00:00Z'));
    });

    it('should default from/to when not provided', async () => {
      setupMariaDBVerification({});

      await controller.getQueryCacheMetrics(mockRequest, instanceId);

      const query = queryBus.execute.mock.calls[1][0] as GetQueryCacheMetricsQuery;
      expect(query.from).toBeInstanceOf(Date);
      expect(query.to).toBeInstanceOf(Date);
    });
  });

  describe('getAriaMetrics', () => {
    it('should return Aria metrics for a MariaDB instance', async () => {
      const mockMetrics = { pagecacheHitRatio: 98.2, blocksUsed: 500 };
      setupMariaDBVerification(mockMetrics);

      const result = await controller.getAriaMetrics(mockRequest, instanceId);

      expect(result).toEqual(mockMetrics);
      expect(queryBus.execute).toHaveBeenCalledTimes(2);
    });

    it('should pass correct params to GetAriaMetricsQuery', async () => {
      setupMariaDBVerification({});

      await controller.getAriaMetrics(
        mockRequest,
        instanceId,
        '2024-01-01T00:00:00Z',
        '2024-01-02T00:00:00Z',
      );

      const query = queryBus.execute.mock.calls[1][0] as GetAriaMetricsQuery;
      expect(query.instanceId).toBe(instanceId);
      expect(query.organizationId).toBe(orgId);
      expect(query.from).toEqual(new Date('2024-01-01T00:00:00Z'));
      expect(query.to).toEqual(new Date('2024-01-02T00:00:00Z'));
    });
  });

  describe('getColumnStoreMetrics', () => {
    it('should return ColumnStore metrics for a MariaDB instance', async () => {
      const mockMetrics = { extentUtilization: 75.3, pmCacheHitRatio: 90.1 };
      setupMariaDBVerification(mockMetrics);

      const result = await controller.getColumnStoreMetrics(mockRequest, instanceId);

      expect(result).toEqual(mockMetrics);
      expect(queryBus.execute).toHaveBeenCalledTimes(2);
    });

    it('should pass correct params to GetColumnStoreMetricsQuery', async () => {
      setupMariaDBVerification({});

      await controller.getColumnStoreMetrics(
        mockRequest,
        instanceId,
        '2024-06-01T00:00:00Z',
        '2024-06-02T00:00:00Z',
      );

      const query = queryBus.execute.mock.calls[1][0] as GetColumnStoreMetricsQuery;
      expect(query.instanceId).toBe(instanceId);
      expect(query.organizationId).toBe(orgId);
    });
  });

  describe('getSpiderMetrics', () => {
    it('should return Spider metrics for a MariaDB instance', async () => {
      const mockMetrics = { connectionPoolUtilization: 45.2, linkErrors: 3 };
      setupMariaDBVerification(mockMetrics);

      const result = await controller.getSpiderMetrics(mockRequest, instanceId);

      expect(result).toEqual(mockMetrics);
      expect(queryBus.execute).toHaveBeenCalledTimes(2);
    });

    it('should pass correct params to GetSpiderMetricsQuery', async () => {
      setupMariaDBVerification({});

      await controller.getSpiderMetrics(
        mockRequest,
        instanceId,
        '2024-01-01T00:00:00Z',
        '2024-01-02T00:00:00Z',
      );

      const query = queryBus.execute.mock.calls[1][0] as GetSpiderMetricsQuery;
      expect(query.instanceId).toBe(instanceId);
      expect(query.organizationId).toBe(orgId);
    });
  });

  describe('getThreadPoolMetrics', () => {
    it('should return thread pool metrics for a MariaDB instance', async () => {
      const mockMetrics = { utilization: 60.5, queueDepth: 12, overflowCount: 0 };
      setupMariaDBVerification(mockMetrics);

      const result = await controller.getThreadPoolMetrics(mockRequest, instanceId);

      expect(result).toEqual(mockMetrics);
      expect(queryBus.execute).toHaveBeenCalledTimes(2);
    });

    it('should pass correct params to GetThreadPoolMetricsQuery', async () => {
      setupMariaDBVerification({});

      await controller.getThreadPoolMetrics(
        mockRequest,
        instanceId,
        '2024-01-01T00:00:00Z',
        '2024-01-02T00:00:00Z',
      );

      const query = queryBus.execute.mock.calls[1][0] as GetThreadPoolMetricsQuery;
      expect(query.instanceId).toBe(instanceId);
      expect(query.organizationId).toBe(orgId);
    });
  });

  describe('getUserStats', () => {
    it('should return user stats for a MariaDB instance', async () => {
      const mockStats = {
        users: [{ username: 'admin', cpuTime: 120.5 }],
        total: 1,
      };
      setupMariaDBVerification(mockStats);

      const result = await controller.getUserStats(mockRequest, instanceId);

      expect(result).toEqual(mockStats);
      expect(queryBus.execute).toHaveBeenCalledTimes(2);
    });

    it('should use default sortBy, order, page, pageSize', async () => {
      setupMariaDBVerification({});

      await controller.getUserStats(mockRequest, instanceId);

      const query = queryBus.execute.mock.calls[1][0] as GetUserStatsQuery;
      expect(query.sortBy).toBe('cpu_time');
      expect(query.order).toBe('DESC');
      expect(query.page).toBe(1);
      expect(query.pageSize).toBe(50);
    });

    it('should pass custom sortBy, order, page, pageSize', async () => {
      setupMariaDBVerification({});

      await controller.getUserStats(
        mockRequest,
        instanceId,
        '2024-01-01T00:00:00Z',
        '2024-01-02T00:00:00Z',
        'rows_read',
        'ASC',
        3,
        25,
      );

      const query = queryBus.execute.mock.calls[1][0] as GetUserStatsQuery;
      expect(query.sortBy).toBe('rows_read');
      expect(query.order).toBe('ASC');
      expect(query.page).toBe(3);
      expect(query.pageSize).toBe(25);
    });

    it('should pass from/to timestamps to GetUserStatsQuery', async () => {
      setupMariaDBVerification({});

      await controller.getUserStats(
        mockRequest,
        instanceId,
        '2024-06-01T00:00:00Z',
        '2024-06-02T00:00:00Z',
      );

      const query = queryBus.execute.mock.calls[1][0] as GetUserStatsQuery;
      expect(query.from).toEqual(new Date('2024-06-01T00:00:00Z'));
      expect(query.to).toEqual(new Date('2024-06-02T00:00:00Z'));
    });
  });

  describe('getReplicationChannels', () => {
    it('should return replication channels for a MariaDB instance', async () => {
      const mockChannels = {
        channels: [
          { channelName: 'master1', slaveIoRunning: 'Yes', lag: 0 },
        ],
      };
      setupMariaDBVerification(mockChannels);

      const result = await controller.getReplicationChannels(mockRequest, instanceId);

      expect(result).toEqual(mockChannels);
      expect(queryBus.execute).toHaveBeenCalledTimes(2);
    });

    it('should pass correct params to GetReplicationChannelsQuery', async () => {
      setupMariaDBVerification({});

      await controller.getReplicationChannels(
        mockRequest,
        instanceId,
        '2024-01-01T00:00:00Z',
        '2024-01-02T00:00:00Z',
      );

      const query = queryBus.execute.mock.calls[1][0] as GetReplicationChannelsQuery;
      expect(query.instanceId).toBe(instanceId);
      expect(query.organizationId).toBe(orgId);
      expect(query.from).toEqual(new Date('2024-01-01T00:00:00Z'));
      expect(query.to).toEqual(new Date('2024-01-02T00:00:00Z'));
    });
  });
});
