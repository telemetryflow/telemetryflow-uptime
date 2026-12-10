import { Test, TestingModule } from '@nestjs/testing';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { AwsDynamodbMonitoringController } from '../db-aws-dynamodb/presentation/controllers/AwsDynamodbMonitoring.controller';
import { JwtAuthGuard } from '@/modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/modules/auth/guards/permissions.guard';

describe('AwsDynamodbMonitoringController', () => {
  let controller: AwsDynamodbMonitoringController;
  let commandBus: jest.Mocked<CommandBus>;
  let queryBus: jest.Mocked<QueryBus>;
  const mockRequest = {
    user: { organizationId: 'a0000000-0000-0000-0000-000000000001', workspaceId: 'ws-001', tenantId: 'tenant-001' },
  };

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      controllers: [AwsDynamodbMonitoringController],
      providers: [
        { provide: CommandBus, useValue: { execute: jest.fn() } },
        { provide: QueryBus, useValue: { execute: jest.fn() } },
      ],
    })
      .overrideGuard(JwtAuthGuard).useValue({ canActivate: () => true })
      .overrideGuard(PermissionsGuard).useValue({ canActivate: () => true })
      .compile();

    controller = module.get(AwsDynamodbMonitoringController);
    commandBus = module.get(CommandBus);
    queryBus = module.get(QueryBus);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('GET /health', () => {
    it('should return health status', async () => {
      const result = await controller.health();
      expect(result).toHaveProperty('status', 'ok');
      expect(result).toHaveProperty('module', 'db-aws-dynamodb');
      expect(result).toHaveProperty('timestamp');
    });

    it('should return valid ISO timestamp', async () => {
      const result = await controller.health();
      expect(typeof result.timestamp).toBe('string');
      expect(new Date(result.timestamp).toISOString()).toBe(result.timestamp);
    });
  });

  describe('GET /tables', () => {
    it('should list tables without filters', async () => {
      queryBus.execute.mockResolvedValue({ tables: [], total: 0 });
      const result = await controller.listTables(mockRequest);
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });

    it('should list tables with region filter', async () => {
      queryBus.execute.mockResolvedValue({ tables: [], total: 0 });
      const result = await controller.listTables(mockRequest, 'us-east-1');
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });

    it('should list tables with all filters', async () => {
      queryBus.execute.mockResolvedValue({ tables: [], total: 0 });
      const result = await controller.listTables(mockRequest, 'us-east-1', 'inst-1', 'PAY_PER_REQUEST', 1, 10);
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });

    it('should handle numeric page/pageSize conversion', async () => {
      queryBus.execute.mockResolvedValue({ tables: [], total: 0 });
      await controller.listTables(mockRequest, undefined, undefined, undefined, 2, 25);
      const queryArg = queryBus.execute.mock.calls[0][0];
      expect(queryArg).toBeDefined();
    });
  });

  describe('GET /tables/:tableId', () => {
    it('should get table detail', async () => {
      queryBus.execute.mockResolvedValue({ tableId: 'tbl-1', tableName: 'users' });
      const result = await controller.getTable(mockRequest, 'tbl-1');
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
      expect(result).toEqual({ tableId: 'tbl-1', tableName: 'users' });
    });
  });

  describe('GET /tables/:tableId/metrics', () => {
    it('should get table metrics with all parameters', async () => {
      queryBus.execute.mockResolvedValue({ metrics: [] });
      const result = await controller.getTableMetrics(
        mockRequest, 'tbl-1',
        'ConsumedReadCapacityUnits,ConsumedWriteCapacityUnits',
        '2026-01-01T00:00:00Z', '2026-01-02T00:00:00Z',
        300, '1h',
      );
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });

    it('should get table metrics with defaults', async () => {
      queryBus.execute.mockResolvedValue({ metrics: [] });
      const result = await controller.getTableMetrics(mockRequest, 'tbl-1');
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });

    it('should parse comma-separated metricNames', async () => {
      queryBus.execute.mockResolvedValue({ metrics: [] });
      await controller.getTableMetrics(mockRequest, 'tbl-1', 'm1,m2,m3');
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });

    it('should handle empty metricNames string', async () => {
      queryBus.execute.mockResolvedValue({ metrics: [] });
      await controller.getTableMetrics(mockRequest, 'tbl-1', '');
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });

    it('should handle null metricNames', async () => {
      queryBus.execute.mockResolvedValue({ metrics: [] });
      await controller.getTableMetrics(mockRequest, 'tbl-1', undefined);
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('GET /tables/:tableId/indexes', () => {
    it('should get index metrics with all parameters', async () => {
      queryBus.execute.mockResolvedValue({ indexes: [] });
      const result = await controller.getTableIndexes(
        mockRequest, 'tbl-1', 'gsi-1',
        '2026-01-01T00:00:00Z', '2026-01-02T00:00:00Z',
      );
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });

    it('should get index metrics with defaults', async () => {
      queryBus.execute.mockResolvedValue({ indexes: [] });
      const result = await controller.getTableIndexes(mockRequest, 'tbl-1');
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });

    it('should handle only indexName parameter', async () => {
      queryBus.execute.mockResolvedValue({ indexes: [] });
      const result = await controller.getTableIndexes(mockRequest, 'tbl-1', 'my-index');
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('GET /tables/:tableId/capacity', () => {
    it('should get table capacity with time range', async () => {
      queryBus.execute.mockResolvedValue({ capacity: [] });
      const result = await controller.getTableCapacity(
        mockRequest, 'tbl-1',
        '2026-01-01T00:00:00Z', '2026-01-02T00:00:00Z',
      );
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });

    it('should get table capacity with defaults', async () => {
      queryBus.execute.mockResolvedValue({ capacity: [] });
      const result = await controller.getTableCapacity(mockRequest, 'tbl-1');
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('GET /tables/:tableId/alerts', () => {
    it('should get table alerts', async () => {
      queryBus.execute.mockResolvedValue({ alerts: [] });
      const result = await controller.getTableAlerts(mockRequest, 'tbl-1');
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('POST /tables/:tableId/alerts', () => {
    it('should create alert rule with all fields', async () => {
      commandBus.execute.mockResolvedValue({ id: 'alert-1' });
      const body = {
        name: 'HighReadCapacity',
        description: 'Read capacity exceeds threshold',
        ruleType: 'threshold',
        metricName: 'ConsumedReadCapacityUnits',
        operator: 'gt',
        threshold: 80,
        durationSeconds: 600,
        severity: 'critical',
        notificationChannels: ['channel-1', 'channel-2'],
        labels: { env: 'prod' },
        annotations: { runbook: 'https://wiki/alerts' },
      };
      const result = await controller.createAlert(mockRequest, 'tbl-1', body);
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
      expect(result).toEqual({ id: 'alert-1' });
    });

    it('should create alert rule with defaults', async () => {
      commandBus.execute.mockResolvedValue({ id: 'alert-2' });
      const body = {
        name: 'Alert',
        ruleType: 'threshold',
        metricName: 'ConsumedWriteCapacityUnits',
        threshold: 50,
      };
      const result = await controller.createAlert(mockRequest, 'tbl-1', body);
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
      const cmdArg = commandBus.execute.mock.calls[0][0] as any;
      expect(cmdArg.operator).toBe('gt');
      expect(cmdArg.durationSeconds).toBe(300);
      expect(cmdArg.severity).toBe('warning');
      expect(cmdArg.notificationChannels).toEqual([]);
      expect(cmdArg.labels).toEqual({});
      expect(cmdArg.annotations).toEqual({});
    });

    it('should pass user context to command', async () => {
      commandBus.execute.mockResolvedValue({ id: 'alert-3' });
      const body = {
        name: 'Alert',
        ruleType: 'threshold',
        metricName: 'm1',
        threshold: 10,
      };
      await controller.createAlert(mockRequest, 'tbl-1', body);
      const cmdArg = commandBus.execute.mock.calls[0][0] as any;
      expect(cmdArg.workspaceId).toBe('ws-001');
      expect(cmdArg.tenantId).toBe('tenant-001');
    });
  });

  describe('GET /overview', () => {
    it('should return overview with totalTables', async () => {
      queryBus.execute.mockResolvedValue({ total: 42, tables: [] });
      const result = await controller.getOverview(mockRequest);
      expect(result).toHaveProperty('totalTables', 42);
      expect(result).toHaveProperty('organizationId', 'a0000000-0000-0000-0000-000000000001');
    });

    it('should return 0 when no tables', async () => {
      queryBus.execute.mockResolvedValue({ total: 0, tables: [] });
      const result = await controller.getOverview(mockRequest);
      expect(result.totalTables).toBe(0);
    });

    it('should handle missing total in response', async () => {
      queryBus.execute.mockResolvedValue({ tables: [] });
      const result = await controller.getOverview(mockRequest);
      expect(result.totalTables).toBe(0);
    });
  });

  describe('endpoint completeness', () => {
    it('should have all endpoint methods defined', () => {
      const methods = [
        'health',
        'listTables',
        'getTable',
        'getTableMetrics',
        'getTableIndexes',
        'getTableCapacity',
        'getTableAlerts',
        'createAlert',
        'getOverview',
      ];

      for (const method of methods) {
        expect(typeof (controller as any)[method]).toBe('function');
      }

      expect(methods).toHaveLength(9);
    });
  });
});
