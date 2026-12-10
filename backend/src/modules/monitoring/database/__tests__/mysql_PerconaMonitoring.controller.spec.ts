import { Test, TestingModule } from '@nestjs/testing';
import { QueryBus } from '@nestjs/cqrs';
import { PerconaMonitoringController } from '../db-mysql/presentation/controllers/PerconaMonitoring.controller';
import { JwtAuthGuard } from '@/modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/modules/auth/guards/permissions.guard';
import { GetQueryResponseTimeQuery } from '../db-mysql/application/queries/GetQueryResponseTime.query';
import { GetPXCStatusQuery } from '../db-mysql/application/queries/GetPXCStatus.query';
import { GetPerconaThreadPoolQuery } from '../db-mysql/application/queries/GetPerconaThreadPool.query';
import { GetPerconaUserStatsQuery } from '../db-mysql/application/queries/GetPerconaUserStats.query';
import { GetXtraBackupMetricsQuery } from '../db-mysql/application/queries/GetXtraBackupMetrics.query';
import { GetAuditMetricsQuery } from '../db-mysql/application/queries/GetAuditMetrics.query';

describe('PerconaMonitoringController', () => {
  let controller: PerconaMonitoringController;
  let queryBus: jest.Mocked<QueryBus>;

  const orgId = 'a0000000-0000-0000-0000-000000000001';
  const instanceId = '123e4567-e89b-12d3-a456-426614174001';
  const mockRequest = { user: { organizationId: orgId, userId: 'user-001' } };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [PerconaMonitoringController],
      providers: [
        { provide: QueryBus, useValue: { execute: jest.fn() } },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(PermissionsGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<PerconaMonitoringController>(PerconaMonitoringController);
    queryBus = module.get(QueryBus);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getQueryResponseTime', () => {
    it('should return query response time metrics', async () => {
      const mockMetrics = {
        histogram: [{ time: '1ms', count: 500 }, { time: '10ms', count: 200 }],
      };
      queryBus.execute.mockResolvedValue(mockMetrics);

      const result = await controller.getQueryResponseTime(
        mockRequest,
        instanceId,
        '2024-01-01T00:00:00Z',
        '2024-01-02T00:00:00Z',
      );

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.any(GetQueryResponseTimeQuery),
      );
      expect(result).toEqual(mockMetrics);
    });

    it('should pass correct params to GetQueryResponseTimeQuery', async () => {
      queryBus.execute.mockResolvedValue({});

      await controller.getQueryResponseTime(
        mockRequest,
        instanceId,
        '2024-01-01T00:00:00Z',
        '2024-01-02T00:00:00Z',
      );

      const query = queryBus.execute.mock.calls[0][0] as GetQueryResponseTimeQuery;
      expect(query.instanceId).toBe(instanceId);
      expect(query.organizationId).toBe(orgId);
      expect(query.from).toEqual(new Date('2024-01-01T00:00:00Z'));
      expect(query.to).toEqual(new Date('2024-01-02T00:00:00Z'));
    });

    it('should default from/to when not provided', async () => {
      queryBus.execute.mockResolvedValue({});

      await controller.getQueryResponseTime(mockRequest, instanceId);

      const query = queryBus.execute.mock.calls[0][0] as GetQueryResponseTimeQuery;
      expect(query.from).toBeInstanceOf(Date);
      expect(query.to).toBeInstanceOf(Date);
    });
  });

  describe('getPXCStatus', () => {
    it('should return PXC status metrics', async () => {
      const mockPXC = {
        wsrepClusterSize: 3,
        wsrepClusterStatus: 'Primary',
        wsrepReady: 'ON',
      };
      queryBus.execute.mockResolvedValue(mockPXC);

      const result = await controller.getPXCStatus(
        mockRequest,
        instanceId,
        '2024-01-01T00:00:00Z',
        '2024-01-02T00:00:00Z',
      );

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.any(GetPXCStatusQuery),
      );
      expect(result).toEqual(mockPXC);
    });

    it('should pass correct params to GetPXCStatusQuery', async () => {
      queryBus.execute.mockResolvedValue({});

      await controller.getPXCStatus(
        mockRequest,
        instanceId,
        '2024-06-01T00:00:00Z',
        '2024-06-02T00:00:00Z',
      );

      const query = queryBus.execute.mock.calls[0][0] as GetPXCStatusQuery;
      expect(query.instanceId).toBe(instanceId);
      expect(query.organizationId).toBe(orgId);
      expect(query.from).toEqual(new Date('2024-06-01T00:00:00Z'));
      expect(query.to).toEqual(new Date('2024-06-02T00:00:00Z'));
    });

    it('should default from/to when not provided', async () => {
      queryBus.execute.mockResolvedValue({});

      await controller.getPXCStatus(mockRequest, instanceId);

      const query = queryBus.execute.mock.calls[0][0] as GetPXCStatusQuery;
      expect(query.from).toBeInstanceOf(Date);
      expect(query.to).toBeInstanceOf(Date);
    });
  });

  describe('getThreadPoolMetrics', () => {
    it('should return Percona thread pool metrics', async () => {
      const mockMetrics = {
        threadPoolSize: 16,
        activeThreads: 8,
        pendingRequests: 2,
      };
      queryBus.execute.mockResolvedValue(mockMetrics);

      const result = await controller.getThreadPoolMetrics(
        mockRequest,
        instanceId,
        '2024-01-01T00:00:00Z',
        '2024-01-02T00:00:00Z',
      );

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.any(GetPerconaThreadPoolQuery),
      );
      expect(result).toEqual(mockMetrics);
    });

    it('should pass correct params to GetPerconaThreadPoolQuery', async () => {
      queryBus.execute.mockResolvedValue({});

      await controller.getThreadPoolMetrics(
        mockRequest,
        instanceId,
        '2024-01-01T00:00:00Z',
        '2024-01-02T00:00:00Z',
      );

      const query = queryBus.execute.mock.calls[0][0] as GetPerconaThreadPoolQuery;
      expect(query.instanceId).toBe(instanceId);
      expect(query.organizationId).toBe(orgId);
      expect(query.from).toEqual(new Date('2024-01-01T00:00:00Z'));
      expect(query.to).toEqual(new Date('2024-01-02T00:00:00Z'));
    });

    it('should default from/to when not provided', async () => {
      queryBus.execute.mockResolvedValue({});

      await controller.getThreadPoolMetrics(mockRequest, instanceId);

      const query = queryBus.execute.mock.calls[0][0] as GetPerconaThreadPoolQuery;
      expect(query.from).toBeInstanceOf(Date);
      expect(query.to).toBeInstanceOf(Date);
    });
  });

  describe('getUserStats', () => {
    it('should return Percona user stats', async () => {
      const mockStats = {
        users: [{ username: 'app_user', cpuTime: 340.2, rowsRead: 15000 }],
        total: 1,
      };
      queryBus.execute.mockResolvedValue(mockStats);

      const result = await controller.getUserStats(
        mockRequest,
        instanceId,
        '2024-01-01T00:00:00Z',
        '2024-01-02T00:00:00Z',
      );

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.any(GetPerconaUserStatsQuery),
      );
      expect(result).toEqual(mockStats);
    });

    it('should use default sortBy, order, page, pageSize', async () => {
      queryBus.execute.mockResolvedValue({});

      await controller.getUserStats(mockRequest, instanceId);

      const query = queryBus.execute.mock.calls[0][0] as GetPerconaUserStatsQuery;
      expect(query.sortBy).toBe('cpu_time');
      expect(query.order).toBe('DESC');
      expect(query.page).toBe(1);
      expect(query.pageSize).toBe(50);
    });

    it('should pass custom sortBy, order, page, pageSize', async () => {
      queryBus.execute.mockResolvedValue({});

      await controller.getUserStats(
        mockRequest,
        instanceId,
        '2024-01-01T00:00:00Z',
        '2024-01-02T00:00:00Z',
        'rows_read',
        'ASC',
        5,
        100,
      );

      const query = queryBus.execute.mock.calls[0][0] as GetPerconaUserStatsQuery;
      expect(query.sortBy).toBe('rows_read');
      expect(query.order).toBe('ASC');
      expect(query.page).toBe(5);
      expect(query.pageSize).toBe(100);
    });

    it('should pass from/to timestamps to GetPerconaUserStatsQuery', async () => {
      queryBus.execute.mockResolvedValue({});

      await controller.getUserStats(
        mockRequest,
        instanceId,
        '2024-06-01T00:00:00Z',
        '2024-06-02T00:00:00Z',
      );

      const query = queryBus.execute.mock.calls[0][0] as GetPerconaUserStatsQuery;
      expect(query.from).toEqual(new Date('2024-06-01T00:00:00Z'));
      expect(query.to).toEqual(new Date('2024-06-02T00:00:00Z'));
    });

    it('should default from/to when not provided', async () => {
      queryBus.execute.mockResolvedValue({});

      await controller.getUserStats(mockRequest, instanceId);

      const query = queryBus.execute.mock.calls[0][0] as GetPerconaUserStatsQuery;
      expect(query.from).toBeInstanceOf(Date);
      expect(query.to).toBeInstanceOf(Date);
    });
  });

  describe('getXtraBackupMetrics', () => {
    it('should return XtraBackup metrics', async () => {
      const mockMetrics = {
        lastBackupTime: '2024-01-01T12:00:00Z',
        backupSize: '50GB',
        backupStatus: 'completed',
      };
      queryBus.execute.mockResolvedValue(mockMetrics);

      const result = await controller.getXtraBackupMetrics(
        mockRequest,
        instanceId,
        '2024-01-01T00:00:00Z',
        '2024-01-02T00:00:00Z',
      );

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.any(GetXtraBackupMetricsQuery),
      );
      expect(result).toEqual(mockMetrics);
    });

    it('should pass correct params to GetXtraBackupMetricsQuery', async () => {
      queryBus.execute.mockResolvedValue({});

      await controller.getXtraBackupMetrics(
        mockRequest,
        instanceId,
        '2024-01-01T00:00:00Z',
        '2024-01-02T00:00:00Z',
      );

      const query = queryBus.execute.mock.calls[0][0] as GetXtraBackupMetricsQuery;
      expect(query.instanceId).toBe(instanceId);
      expect(query.organizationId).toBe(orgId);
      expect(query.from).toEqual(new Date('2024-01-01T00:00:00Z'));
      expect(query.to).toEqual(new Date('2024-01-02T00:00:00Z'));
    });

    it('should default from/to when not provided', async () => {
      queryBus.execute.mockResolvedValue({});

      await controller.getXtraBackupMetrics(mockRequest, instanceId);

      const query = queryBus.execute.mock.calls[0][0] as GetXtraBackupMetricsQuery;
      expect(query.from).toBeInstanceOf(Date);
      expect(query.to).toBeInstanceOf(Date);
    });
  });

  describe('getAuditMetrics', () => {
    it('should return audit metrics', async () => {
      const mockMetrics = {
        totalEvents: 15000,
        loginFailures: 23,
        privilegeEscalations: 0,
      };
      queryBus.execute.mockResolvedValue(mockMetrics);

      const result = await controller.getAuditMetrics(
        mockRequest,
        instanceId,
        '2024-01-01T00:00:00Z',
        '2024-01-02T00:00:00Z',
      );

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.any(GetAuditMetricsQuery),
      );
      expect(result).toEqual(mockMetrics);
    });

    it('should pass correct params to GetAuditMetricsQuery', async () => {
      queryBus.execute.mockResolvedValue({});

      await controller.getAuditMetrics(
        mockRequest,
        instanceId,
        '2024-01-01T00:00:00Z',
        '2024-01-02T00:00:00Z',
      );

      const query = queryBus.execute.mock.calls[0][0] as GetAuditMetricsQuery;
      expect(query.instanceId).toBe(instanceId);
      expect(query.organizationId).toBe(orgId);
      expect(query.from).toEqual(new Date('2024-01-01T00:00:00Z'));
      expect(query.to).toEqual(new Date('2024-01-02T00:00:00Z'));
    });

    it('should default from/to when not provided', async () => {
      queryBus.execute.mockResolvedValue({});

      await controller.getAuditMetrics(mockRequest, instanceId);

      const query = queryBus.execute.mock.calls[0][0] as GetAuditMetricsQuery;
      expect(query.from).toBeInstanceOf(Date);
      expect(query.to).toBeInstanceOf(Date);
    });
  });
});
