import { Test, TestingModule } from '@nestjs/testing';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { AwsRdsMysqlMonitoringController } from '../db-aws-rds-mysql/presentation/controllers/AwsRdsMysqlMonitoring.controller';
import { JwtAuthGuard } from '@/modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/modules/auth/guards/permissions.guard';

describe('AwsRdsMysqlMonitoringController', () => {
  let controller: AwsRdsMysqlMonitoringController;
  let commandBus: jest.Mocked<CommandBus>;
  let queryBus: jest.Mocked<QueryBus>;
  const mockRequest = { user: { organizationId: 'a0000000-0000-0000-0000-000000000001' } };

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      controllers: [AwsRdsMysqlMonitoringController],
      providers: [
        { provide: CommandBus, useValue: { execute: jest.fn() } },
        { provide: QueryBus, useValue: { execute: jest.fn() } },
      ],
    })
      .overrideGuard(JwtAuthGuard).useValue({ canActivate: () => true })
      .overrideGuard(PermissionsGuard).useValue({ canActivate: () => true })
      .compile();
    controller = module.get(AwsRdsMysqlMonitoringController);
    commandBus = module.get(CommandBus);
    queryBus = module.get(QueryBus);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('GET /overview', () => {
    it('should call queryBus with GetOverviewQuery', async () => {
      queryBus.execute.mockResolvedValue({ totalInstances: 5 });
      const result = await controller.getOverview(mockRequest);
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
      expect(result).toEqual({ totalInstances: 5 });
    });
  });

  describe('GET /credentials', () => {
    it('should list credentials without pagination', async () => {
      queryBus.execute.mockResolvedValue([{ id: 'cred-1' }]);
      const result = await controller.listCredentials(mockRequest);
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
      expect(result).toEqual([{ id: 'cred-1' }]);
    });

    it('should list credentials with page and limit', async () => {
      queryBus.execute.mockResolvedValue({ data: [], total: 0 });
      const result = await controller.listCredentials(mockRequest, '2', '10');
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
      expect(result).toEqual({ data: [], total: 0 });
    });
  });

  describe('GET /credentials/:id', () => {
    it('should get credential by id', async () => {
      queryBus.execute.mockResolvedValue({ id: 'cred-1', name: 'test' });
      const result = await controller.getCredential(mockRequest, 'cred-1');
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
      expect(result).toEqual({ id: 'cred-1', name: 'test' });
    });
  });

  describe('POST /credentials', () => {
    it('should create credential with all fields', async () => {
      commandBus.execute.mockResolvedValue({ id: 'cred-new' });
      const dto = {
        name: 'test-cred',
        credentialType: 'access_key',
        accessKeyId: 'AKIAxxx',
        secretAccessKey: 'secret',
        roleArn: 'arn:aws:iam::123:role/test',
        externalId: 'ext-1',
        region: 'eu-west-1',
        workspaceId: 'ws-001',
      };
      const result = await controller.createCredential(mockRequest, dto as any);
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
      expect(result).toEqual({ id: 'cred-new' });
    });

    it('should create credential with defaults (no region)', async () => {
      commandBus.execute.mockResolvedValue({ id: 'cred-new' });
      const dto = {
        name: 'test-cred',
        credentialType: 'access_key',
        accessKeyId: 'AKIAxxx',
        secretAccessKey: 'secret',
      };
      await controller.createCredential(mockRequest, dto as any);
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('PATCH /credentials/:id', () => {
    it('should update credential', async () => {
      commandBus.execute.mockResolvedValue({ id: 'cred-1', name: 'updated' });
      const dto = { name: 'updated', secretAccessKey: 'newsecret' };
      const result = await controller.updateCredential(mockRequest, 'cred-1', dto as any);
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
      expect(result).toEqual({ id: 'cred-1', name: 'updated' });
    });
  });

  describe('DELETE /credentials/:id', () => {
    it('should delete credential', async () => {
      commandBus.execute.mockResolvedValue(undefined);
      const result = await controller.deleteCredential(mockRequest, 'cred-1');
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
      expect(result).toBeUndefined();
    });
  });

  describe('POST /credentials/:id/validate', () => {
    it('should validate credential', async () => {
      commandBus.execute.mockResolvedValue({ valid: true });
      const result = await controller.validateCredential(mockRequest, 'cred-1');
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
      expect(result).toEqual({ valid: true });
    });
  });

  describe('GET /instances', () => {
    it('should list instances without filters', async () => {
      queryBus.execute.mockResolvedValue([{ id: 'inst-1' }]);
      const result = await controller.listInstances(mockRequest);
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
      expect(result).toEqual([{ id: 'inst-1' }]);
    });

    it('should list instances with status and engine filters', async () => {
      queryBus.execute.mockResolvedValue([]);
      const result = await controller.listInstances(mockRequest, 'available', 'mysql', '1', '10');
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });

    it('should list instances with pagination only', async () => {
      queryBus.execute.mockResolvedValue({ data: [], total: 0 });
      const result = await controller.listInstances(mockRequest, undefined, undefined, '2', '5');
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('GET /instances/discover', () => {
    it('should discover instances with credentialId', async () => {
      queryBus.execute.mockResolvedValue([{ dbInstanceIdentifier: 'db-1' }]);
      const result = await controller.discoverInstances(mockRequest, 'cred-1');
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
      expect(result).toEqual([{ dbInstanceIdentifier: 'db-1' }]);
    });

    it('should discover instances with engine filter', async () => {
      queryBus.execute.mockResolvedValue([]);
      const result = await controller.discoverInstances(mockRequest, 'cred-1', 'mysql');
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('POST /instances', () => {
    it('should register instance', async () => {
      commandBus.execute.mockResolvedValue({ id: 'inst-new' });
      const dto = {
        credentialId: 'cred-1',
        dbInstanceIdentifier: 'my-db-instance',
        displayName: 'My DB',
        workspaceId: 'ws-001',
      };
      const result = await controller.registerInstance(mockRequest, dto as any);
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
      expect(result).toEqual({ id: 'inst-new' });
    });

    it('should register instance without optional fields', async () => {
      commandBus.execute.mockResolvedValue({ id: 'inst-new' });
      const dto = {
        credentialId: 'cred-1',
        dbInstanceIdentifier: 'my-db-instance',
      };
      const result = await controller.registerInstance(mockRequest, dto as any);
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('GET /instances/:id', () => {
    it('should get instance by id', async () => {
      queryBus.execute.mockResolvedValue({ id: 'inst-1', status: 'available' });
      const result = await controller.getInstance(mockRequest, 'inst-1');
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
      expect(result).toEqual({ id: 'inst-1', status: 'available' });
    });
  });

  describe('PATCH /instances/:id', () => {
    it('should update instance', async () => {
      commandBus.execute.mockResolvedValue({ id: 'inst-1', displayName: 'Updated' });
      const dto = { displayName: 'Updated', collectionEnabled: true, agentConnectionId: 'agent-1' };
      const result = await controller.updateInstance(mockRequest, 'inst-1', dto as any);
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
      expect(result).toEqual({ id: 'inst-1', displayName: 'Updated' });
    });

    it('should update instance with partial dto', async () => {
      commandBus.execute.mockResolvedValue({ id: 'inst-1' });
      const dto = { collectionEnabled: false };
      const result = await controller.updateInstance(mockRequest, 'inst-1', dto as any);
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('DELETE /instances/:id', () => {
    it('should delete instance', async () => {
      commandBus.execute.mockResolvedValue(undefined);
      const result = await controller.deleteInstance(mockRequest, 'inst-1');
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
      expect(result).toBeUndefined();
    });
  });

  describe('GET /instances/:id/metrics', () => {
    it('should get metrics with all dto fields', async () => {
      queryBus.execute.mockResolvedValue({ metrics: [] });
      const dto = {
        metricNames: ['CPUUtilization', 'FreeableMemory'],
        start: '2026-01-01T00:00:00Z',
        end: '2026-01-02T00:00:00Z',
        step: '5m',
        source: 'cloudwatch',
      };
      const result = await controller.getMetrics(mockRequest, 'inst-1', dto as any);
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
      expect(result).toEqual({ metrics: [] });
    });

    it('should get metrics with default step', async () => {
      queryBus.execute.mockResolvedValue({ metrics: [] });
      const dto = {
        metricNames: ['CPUUtilization'],
        start: '2026-01-01T00:00:00Z',
        end: '2026-01-02T00:00:00Z',
      };
      const result = await controller.getMetrics(mockRequest, 'inst-1', dto as any);
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('GET /instances/:id/queries', () => {
    it('should get queries with start and end', async () => {
      queryBus.execute.mockResolvedValue({ queries: [] });
      const dto = { start: '2026-01-01T00:00:00Z', end: '2026-01-02T00:00:00Z', page: 1, limit: 20 };
      const result = await controller.getQueries(mockRequest, 'inst-1', dto as any);
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });

    it('should get queries with default time range', async () => {
      queryBus.execute.mockResolvedValue({ queries: [] });
      const dto = {};
      const result = await controller.getQueries(mockRequest, 'inst-1', dto as any);
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });

    it('should get queries with only end provided', async () => {
      queryBus.execute.mockResolvedValue({ queries: [] });
      const dto = { end: '2026-01-02T00:00:00Z' };
      const result = await controller.getQueries(mockRequest, 'inst-1', dto as any);
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('GET /instances/:id/slow-queries', () => {
    it('should get slow queries with time range', async () => {
      queryBus.execute.mockResolvedValue({ slowQueries: [] });
      const dto = { start: '2026-01-01T00:00:00Z', end: '2026-01-02T00:00:00Z' };
      const result = await controller.getSlowQueries(mockRequest, 'inst-1', dto as any);
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });

    it('should get slow queries with default time range', async () => {
      queryBus.execute.mockResolvedValue({ slowQueries: [] });
      const dto = {};
      const result = await controller.getSlowQueries(mockRequest, 'inst-1', dto as any);
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });

    it('should get slow queries with pagination', async () => {
      queryBus.execute.mockResolvedValue({ slowQueries: [] });
      const dto = { page: 2, limit: 5 };
      const result = await controller.getSlowQueries(mockRequest, 'inst-1', dto as any);
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('GET /instances/:id/events', () => {
    it('should get events with all parameters', async () => {
      queryBus.execute.mockResolvedValue({ events: [] });
      const dto = {
        start: '2026-01-01T00:00:00Z',
        end: '2026-01-02T00:00:00Z',
        eventCategory: 'configuration change',
        page: 1,
        limit: 50,
      };
      const result = await controller.getEvents(mockRequest, 'inst-1', dto as any);
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });

    it('should get events with default time range', async () => {
      queryBus.execute.mockResolvedValue({ events: [] });
      const dto = {};
      const result = await controller.getEvents(mockRequest, 'inst-1', dto as any);
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });

    it('should get events with only start', async () => {
      queryBus.execute.mockResolvedValue({ events: [] });
      const dto = { start: '2026-01-01T00:00:00Z' };
      const result = await controller.getEvents(mockRequest, 'inst-1', dto as any);
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('GET /instances/:id/performance-insights', () => {
    it('should get performance insights', async () => {
      queryBus.execute.mockResolvedValue({ pi: [] });
      const dto = { start: '2026-01-01T00:00:00Z', end: '2026-01-02T00:00:00Z', dimensionGroup: 'db.load' };
      const result = await controller.getPerformanceInsights(mockRequest, 'inst-1', dto as any);
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });

    it('should get performance insights without dimensionGroup', async () => {
      queryBus.execute.mockResolvedValue({ pi: [] });
      const dto = { start: '2026-01-01T00:00:00Z', end: '2026-01-02T00:00:00Z' };
      const result = await controller.getPerformanceInsights(mockRequest, 'inst-1', dto as any);
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('GET /instances/:id/replicas', () => {
    it('should get replicas for instance', async () => {
      queryBus.execute.mockResolvedValue([{ id: 'replica-1' }]);
      const result = await controller.getReplicas(mockRequest, 'inst-1');
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
      expect(result).toEqual([{ id: 'replica-1' }]);
    });
  });

  describe('GET /health', () => {
    it('should return health status', async () => {
      const result = await controller.health();
      expect(result).toHaveProperty('status', 'ok');
      expect(result).toHaveProperty('module', 'db-aws-rds-mysql');
      expect(result).toHaveProperty('timestamp');
    });

    it('should return valid ISO timestamp', async () => {
      const result = await controller.health();
      expect(typeof result.timestamp).toBe('string');
      expect(new Date(result.timestamp).toISOString()).toBe(result.timestamp);
    });
  });

  describe('endpoint completeness', () => {
    it('should have all 20 endpoint methods defined', () => {
      const methods = [
        'getOverview',
        'listCredentials',
        'getCredential',
        'createCredential',
        'updateCredential',
        'deleteCredential',
        'validateCredential',
        'listInstances',
        'discoverInstances',
        'registerInstance',
        'getInstance',
        'updateInstance',
        'deleteInstance',
        'getMetrics',
        'getQueries',
        'getSlowQueries',
        'getEvents',
        'getPerformanceInsights',
        'getReplicas',
        'health',
      ];

      for (const method of methods) {
        expect(typeof (controller as any)[method]).toBe('function');
      }

      expect(methods).toHaveLength(20);
    });
  });
});
