import { Test, TestingModule } from '@nestjs/testing';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { MySQLMonitoringController } from '../db-mysql/presentation/controllers/MySQLMonitoring.controller';
import { JwtAuthGuard } from '@/modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/modules/auth/guards/permissions.guard';
import { RegisterInstanceCommand } from '../db-mysql/application/commands/RegisterInstance.command';
import { UpdateInstanceCommand } from '../db-mysql/application/commands/UpdateInstance.command';
import { DeregisterInstanceCommand } from '../db-mysql/application/commands/DeregisterInstance.command';
import { GetInstanceQuery } from '../db-mysql/application/queries/GetInstance.query';
import { ListInstancesQuery } from '../db-mysql/application/queries/ListInstances.query';
import { GetInstanceMetricsQuery } from '../db-mysql/application/queries/GetInstanceMetrics.query';
import { GetInstanceMetricsSummaryQuery } from '../db-mysql/application/queries/GetInstanceMetricsSummary.query';
import { ListQueryDigestsQuery } from '../db-mysql/application/queries/ListQueryDigests.query';
import { GetQueryDigestDetailQuery } from '../db-mysql/application/queries/GetQueryDigestDetail.query';
import { GetSlowQueryLogQuery } from '../db-mysql/application/queries/GetSlowQueryLog.query';
import { GetSchemaOverviewQuery } from '../db-mysql/application/queries/GetSchemaOverview.query';
import { GetTableDetailsQuery } from '../db-mysql/application/queries/GetTableDetails.query';
import { GetReplicationStatusQuery } from '../db-mysql/application/queries/GetReplicationStatus.query';
import { GetInstanceStatsQuery } from '../db-mysql/application/queries/GetInstanceStats.query';

describe('MySQLMonitoringController', () => {
  let controller: MySQLMonitoringController;
  let commandBus: jest.Mocked<CommandBus>;
  let queryBus: jest.Mocked<QueryBus>;

  const orgId = 'a0000000-0000-0000-0000-000000000001';
  const instanceId = '123e4567-e89b-12d3-a456-426614174001';
  const mockRequest = { user: { organizationId: orgId, userId: 'user-001' } };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MySQLMonitoringController],
      providers: [
        { provide: CommandBus, useValue: { execute: jest.fn() } },
        { provide: QueryBus, useValue: { execute: jest.fn() } },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(PermissionsGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<MySQLMonitoringController>(MySQLMonitoringController);
    commandBus = module.get(CommandBus);
    queryBus = module.get(QueryBus);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('listInstances', () => {
    it('should list instances with default pagination', async () => {
      const mockResult = { instances: [], total: 0 };
      queryBus.execute.mockResolvedValue(mockResult);

      const result = await controller.listInstances(mockRequest);

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.any(ListInstancesQuery),
      );
      expect(result).toEqual(mockResult);
    });

    it('should list instances with all query params', async () => {
      const mockResult = { instances: [{ id: instanceId }], total: 1 };
      queryBus.execute.mockResolvedValue(mockResult);

      const result = await controller.listInstances(
        mockRequest,
        'online',
        'mysql',
        'prod',
        2,
        10,
      );

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.any(ListInstancesQuery),
      );
      expect(result).toEqual(mockResult);
    });

    it('should default page to 1 and pageSize to 20 when undefined', async () => {
      queryBus.execute.mockResolvedValue({ instances: [], total: 0 });

      await controller.listInstances(mockRequest, undefined, undefined, undefined, undefined, undefined);

      const call = queryBus.execute.mock.calls[0][0] as ListInstancesQuery;
      expect(call.page).toBe(1);
      expect(call.pageSize).toBe(20);
    });

    it('should convert string page/pageSize to numbers', async () => {
      queryBus.execute.mockResolvedValue({ instances: [], total: 0 });

      await controller.listInstances(mockRequest, undefined, undefined, undefined, 3 as any, 50 as any);

      const call = queryBus.execute.mock.calls[0][0] as ListInstancesQuery;
      expect(call.page).toBe(3);
      expect(call.pageSize).toBe(50);
    });
  });

  describe('registerInstance', () => {
    const dto = {
      name: 'test-db',
      displayName: 'Test Database',
      type: 'mysql',
      host: 'db.example.com',
      port: 3306,
      username: 'admin',
      password: 'secret',
      tlsEnabled: true,
      databaseName: 'app_db',
      tags: { env: 'prod' },
      collectionIntervalSeconds: 30,
      queryAnalyticsEnabled: false,
      schemaMonitoringEnabled: true,
      includeDatabases: ['app_db'],
      excludeDatabases: ['mysql'],
    };

    it('should register a new instance', async () => {
      const mockResult = { id: instanceId, ...dto };
      commandBus.execute.mockResolvedValue(mockResult);

      const result = await controller.registerInstance(mockRequest, dto as any);

      expect(commandBus.execute).toHaveBeenCalledWith(
        expect.any(RegisterInstanceCommand),
      );
      expect(result).toEqual(mockResult);
    });

    it('should pass all DTO fields to command', async () => {
      commandBus.execute.mockResolvedValue({ id: instanceId });

      await controller.registerInstance(mockRequest, dto as any);

      const cmd = commandBus.execute.mock.calls[0][0] as RegisterInstanceCommand;
      expect(cmd.name).toBe('test-db');
      expect(cmd.displayName).toBe('Test Database');
      expect(cmd.type).toBe('mysql');
      expect(cmd.host).toBe('db.example.com');
      expect(cmd.port).toBe(3306);
      expect(cmd.username).toBe('admin');
      expect(cmd.password).toBe('secret');
      expect(cmd.tlsEnabled).toBe(true);
      expect(cmd.databaseName).toBe('app_db');
      expect(cmd.tags).toEqual({ env: 'prod' });
      expect(cmd.collectionIntervalSeconds).toBe(30);
      expect(cmd.queryAnalyticsEnabled).toBe(false);
      expect(cmd.schemaMonitoringEnabled).toBe(true);
      expect(cmd.includeDatabases).toEqual(['app_db']);
      expect(cmd.excludeDatabases).toEqual(['mysql']);
      expect(cmd.organizationId).toBe(orgId);
    });

    it('should use defaults for optional DTO fields', async () => {
      const minimalDto = {
        name: 'minimal-db',
        displayName: undefined,
        type: 'mysql',
        host: 'db.example.com',
        port: 3306,
        username: 'admin',
        password: 'secret',
      };

      commandBus.execute.mockResolvedValue({ id: instanceId });

      await controller.registerInstance(mockRequest, minimalDto as any);

      const cmd = commandBus.execute.mock.calls[0][0] as RegisterInstanceCommand;
      expect(cmd.tlsEnabled).toBe(false);
      expect(cmd.tags).toEqual({});
      expect(cmd.collectionIntervalSeconds).toBe(15);
      expect(cmd.queryAnalyticsEnabled).toBe(true);
      expect(cmd.schemaMonitoringEnabled).toBe(true);
      expect(cmd.includeDatabases).toEqual([]);
      expect(cmd.excludeDatabases).toEqual([]);
    });
  });

  describe('getInstance', () => {
    it('should get a single instance', async () => {
      const mockInstance = { id: instanceId, name: 'test-db' };
      queryBus.execute.mockResolvedValue(mockInstance);

      const result = await controller.getInstance(mockRequest, instanceId);

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.any(GetInstanceQuery),
      );
      expect(result).toEqual(mockInstance);
    });

    it('should pass correct instanceId and organizationId', async () => {
      queryBus.execute.mockResolvedValue(null);

      await controller.getInstance(mockRequest, instanceId);

      const query = queryBus.execute.mock.calls[0][0] as GetInstanceQuery;
      expect(query.instanceId).toBe(instanceId);
      expect(query.organizationId).toBe(orgId);
    });
  });

  describe('updateInstance', () => {
    it('should update an instance', async () => {
      const updateDto = {
        displayName: 'Updated Name',
        port: 3307,
      };
      const mockResult = { id: instanceId, ...updateDto };
      commandBus.execute.mockResolvedValue(mockResult);

      const result = await controller.updateInstance(mockRequest, instanceId, updateDto as any);

      expect(commandBus.execute).toHaveBeenCalledWith(
        expect.any(UpdateInstanceCommand),
      );
      expect(result).toEqual(mockResult);
    });

    it('should pass correct params to UpdateInstanceCommand', async () => {
      const updateDto = { host: 'new-host.example.com' };
      commandBus.execute.mockResolvedValue({});

      await controller.updateInstance(mockRequest, instanceId, updateDto as any);

      const cmd = commandBus.execute.mock.calls[0][0] as UpdateInstanceCommand;
      expect(cmd.instanceId).toBe(instanceId);
      expect(cmd.organizationId).toBe(orgId);
      expect(cmd.host).toBe('new-host.example.com');
    });
  });

  describe('deregisterInstance', () => {
    it('should deregister an instance', async () => {
      commandBus.execute.mockResolvedValue(undefined);

      await controller.deregisterInstance(mockRequest, instanceId);

      expect(commandBus.execute).toHaveBeenCalledWith(
        expect.any(DeregisterInstanceCommand),
      );
    });

    it('should pass correct params to DeregisterInstanceCommand', async () => {
      commandBus.execute.mockResolvedValue(undefined);

      await controller.deregisterInstance(mockRequest, instanceId);

      const cmd = commandBus.execute.mock.calls[0][0] as DeregisterInstanceCommand;
      expect(cmd.instanceId).toBe(instanceId);
      expect(cmd.organizationId).toBe(orgId);
    });
  });

  describe('getMetrics', () => {
    it('should get instance metrics', async () => {
      const mockMetrics = { metrics: [{ name: 'connections', data: [] }] };
      queryBus.execute.mockResolvedValue(mockMetrics);

      const result = await controller.getMetrics(
        mockRequest,
        instanceId,
        'connections,queries',
        '2024-01-01T00:00:00Z',
        '2024-01-02T00:00:00Z',
        '120s',
        'UTC',
      );

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.any(GetInstanceMetricsQuery),
      );
      expect(result).toEqual(mockMetrics);
    });

    it('should parse comma-separated metricNames', async () => {
      queryBus.execute.mockResolvedValue({});

      await controller.getMetrics(
        mockRequest,
        instanceId,
        'cpu,memory,disk',
        '2024-01-01T00:00:00Z',
        '2024-01-02T00:00:00Z',
      );

      const query = queryBus.execute.mock.calls[0][0] as GetInstanceMetricsQuery;
      expect(query.metricNames).toEqual(['cpu', 'memory', 'disk']);
    });

    it('should default step to 60s when not provided', async () => {
      queryBus.execute.mockResolvedValue({});

      await controller.getMetrics(
        mockRequest,
        instanceId,
        'connections',
        '2024-01-01T00:00:00Z',
        '2024-01-02T00:00:00Z',
      );

      const query = queryBus.execute.mock.calls[0][0] as GetInstanceMetricsQuery;
      expect(query.step).toBe('60s');
    });

    it('should handle undefined metricNames', async () => {
      queryBus.execute.mockResolvedValue({});

      await controller.getMetrics(
        mockRequest,
        instanceId,
        undefined as any,
        '2024-01-01T00:00:00Z',
        '2024-01-02T00:00:00Z',
      );

      const query = queryBus.execute.mock.calls[0][0] as GetInstanceMetricsQuery;
      expect(query.metricNames).toEqual([]);
    });

    it('should pass timezone to query', async () => {
      queryBus.execute.mockResolvedValue({});

      await controller.getMetrics(
        mockRequest,
        instanceId,
        'connections',
        '2024-01-01T00:00:00Z',
        '2024-01-02T00:00:00Z',
        '60s',
        'America/New_York',
      );

      const query = queryBus.execute.mock.calls[0][0] as GetInstanceMetricsQuery;
      expect(query.timezone).toBe('America/New_York');
    });
  });

  describe('getMetricsSummary', () => {
    it('should get metrics summary', async () => {
      const mockSummary = { qps: 1500, connections: 42 };
      queryBus.execute.mockResolvedValue(mockSummary);

      const result = await controller.getMetricsSummary(mockRequest, instanceId);

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.any(GetInstanceMetricsSummaryQuery),
      );
      expect(result).toEqual(mockSummary);
    });

    it('should pass correct params to GetInstanceMetricsSummaryQuery', async () => {
      queryBus.execute.mockResolvedValue({});

      await controller.getMetricsSummary(mockRequest, instanceId);

      const query = queryBus.execute.mock.calls[0][0] as GetInstanceMetricsSummaryQuery;
      expect(query.instanceId).toBe(instanceId);
      expect(query.organizationId).toBe(orgId);
    });
  });

  describe('listQueryDigests', () => {
    it('should list query digests with defaults', async () => {
      const mockDigests = { digests: [], total: 0 };
      queryBus.execute.mockResolvedValue(mockDigests);

      const result = await controller.listQueryDigests(
        mockRequest,
        instanceId,
        '2024-01-01T00:00:00Z',
        '2024-01-02T00:00:00Z',
      );

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.any(ListQueryDigestsQuery),
      );
      expect(result).toEqual(mockDigests);
    });

    it('should use default sort and order', async () => {
      queryBus.execute.mockResolvedValue({ digests: [], total: 0 });

      await controller.listQueryDigests(
        mockRequest,
        instanceId,
        '2024-01-01T00:00:00Z',
        '2024-01-02T00:00:00Z',
      );

      const query = queryBus.execute.mock.calls[0][0] as ListQueryDigestsQuery;
      expect(query.sort).toBe('avg_time');
      expect(query.order).toBe('desc');
      expect(query.page).toBe(1);
      expect(query.pageSize).toBe(20);
    });

    it('should pass all query params', async () => {
      queryBus.execute.mockResolvedValue({ digests: [], total: 0 });

      await controller.listQueryDigests(
        mockRequest,
        instanceId,
        '2024-01-01T00:00:00Z',
        '2024-01-02T00:00:00Z',
        'exec_count',
        'asc',
        'app_db',
        2,
        50,
      );

      const query = queryBus.execute.mock.calls[0][0] as ListQueryDigestsQuery;
      expect(query.sort).toBe('exec_count');
      expect(query.order).toBe('asc');
      expect(query.schema).toBe('app_db');
      expect(query.page).toBe(2);
      expect(query.pageSize).toBe(50);
    });
  });

  describe('getQueryDigestDetail', () => {
    it('should get query digest detail', async () => {
      const mockDetail = { digest: 'abc123', query: 'SELECT * FROM users' };
      queryBus.execute.mockResolvedValue(mockDetail);

      const result = await controller.getQueryDigestDetail(
        mockRequest,
        instanceId,
        'abc123',
        '2024-01-01T00:00:00Z',
        '2024-01-02T00:00:00Z',
      );

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.any(GetQueryDigestDetailQuery),
      );
      expect(result).toEqual(mockDetail);
    });

    it('should pass correct params to GetQueryDigestDetailQuery', async () => {
      queryBus.execute.mockResolvedValue({});

      await controller.getQueryDigestDetail(
        mockRequest,
        instanceId,
        'def456',
        '2024-01-01T00:00:00Z',
        '2024-01-02T00:00:00Z',
      );

      const query = queryBus.execute.mock.calls[0][0] as GetQueryDigestDetailQuery;
      expect(query.instanceId).toBe(instanceId);
      expect(query.digest).toBe('def456');
      expect(query.from).toBe('2024-01-01T00:00:00Z');
      expect(query.to).toBe('2024-01-02T00:00:00Z');
      expect(query.organizationId).toBe(orgId);
    });
  });

  describe('getSlowQueries', () => {
    it('should get slow queries', async () => {
      const mockSlowQueries = { queries: [], total: 0 };
      queryBus.execute.mockResolvedValue(mockSlowQueries);

      const result = await controller.getSlowQueries(
        mockRequest,
        instanceId,
        '2024-01-01T00:00:00Z',
        '2024-01-02T00:00:00Z',
        5000,
      );

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.any(GetSlowQueryLogQuery),
      );
      expect(result).toEqual(mockSlowQueries);
    });

    it('should pass threshold as undefined when not provided', async () => {
      queryBus.execute.mockResolvedValue({ queries: [] });

      await controller.getSlowQueries(
        mockRequest,
        instanceId,
        '2024-01-01T00:00:00Z',
        '2024-01-02T00:00:00Z',
      );

      const query = queryBus.execute.mock.calls[0][0] as GetSlowQueryLogQuery;
      expect(query.threshold).toBeUndefined();
    });

    it('should pass correct params to GetSlowQueryLogQuery', async () => {
      queryBus.execute.mockResolvedValue({});

      await controller.getSlowQueries(
        mockRequest,
        instanceId,
        '2024-01-01T00:00:00Z',
        '2024-01-02T00:00:00Z',
        10000,
      );

      const query = queryBus.execute.mock.calls[0][0] as GetSlowQueryLogQuery;
      expect(query.instanceId).toBe(instanceId);
      expect(query.from).toBe('2024-01-01T00:00:00Z');
      expect(query.to).toBe('2024-01-02T00:00:00Z');
      expect(query.threshold).toBe(10000);
      expect(query.organizationId).toBe(orgId);
    });
  });

  describe('getSchemaOverview', () => {
    it('should get schema overview', async () => {
      const mockSchema = { databases: [{ name: 'app_db', tables: 10 }] };
      queryBus.execute.mockResolvedValue(mockSchema);

      const result = await controller.getSchemaOverview(mockRequest, instanceId);

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.any(GetSchemaOverviewQuery),
      );
      expect(result).toEqual(mockSchema);
    });

    it('should pass correct params to GetSchemaOverviewQuery', async () => {
      queryBus.execute.mockResolvedValue({});

      await controller.getSchemaOverview(mockRequest, instanceId);

      const query = queryBus.execute.mock.calls[0][0] as GetSchemaOverviewQuery;
      expect(query.instanceId).toBe(instanceId);
      expect(query.organizationId).toBe(orgId);
    });
  });

  describe('getTableDetails', () => {
    it('should get table details', async () => {
      const mockTable = { name: 'users', rows: 1000, columns: [] };
      queryBus.execute.mockResolvedValue(mockTable);

      const result = await controller.getTableDetails(
        mockRequest,
        instanceId,
        'app_db',
        'users',
      );

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.any(GetTableDetailsQuery),
      );
      expect(result).toEqual(mockTable);
    });

    it('should pass correct params to GetTableDetailsQuery', async () => {
      queryBus.execute.mockResolvedValue({});

      await controller.getTableDetails(
        mockRequest,
        instanceId,
        'app_db',
        'orders',
      );

      const query = queryBus.execute.mock.calls[0][0] as GetTableDetailsQuery;
      expect(query.instanceId).toBe(instanceId);
      expect(query.database).toBe('app_db');
      expect(query.table).toBe('orders');
      expect(query.organizationId).toBe(orgId);
    });
  });

  describe('getReplicationStatus', () => {
    it('should get replication status', async () => {
      const mockReplication = { master: { host: 'master.db' }, slaves: [] };
      queryBus.execute.mockResolvedValue(mockReplication);

      const result = await controller.getReplicationStatus(mockRequest, instanceId);

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.any(GetReplicationStatusQuery),
      );
      expect(result).toEqual(mockReplication);
    });

    it('should pass correct params to GetReplicationStatusQuery', async () => {
      queryBus.execute.mockResolvedValue({});

      await controller.getReplicationStatus(mockRequest, instanceId);

      const query = queryBus.execute.mock.calls[0][0] as GetReplicationStatusQuery;
      expect(query.instanceId).toBe(instanceId);
      expect(query.organizationId).toBe(orgId);
    });
  });

  describe('getStats', () => {
    it('should get aggregate instance stats', async () => {
      const mockStats = { total: 5, online: 3, offline: 2 };
      queryBus.execute.mockResolvedValue(mockStats);

      const result = await controller.getStats(mockRequest);

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.any(GetInstanceStatsQuery),
      );
      expect(result).toEqual(mockStats);
    });

    it('should pass correct organizationId to GetInstanceStatsQuery', async () => {
      queryBus.execute.mockResolvedValue({});

      await controller.getStats(mockRequest);

      const query = queryBus.execute.mock.calls[0][0] as GetInstanceStatsQuery;
      expect(query.organizationId).toBe(orgId);
    });
  });
});
