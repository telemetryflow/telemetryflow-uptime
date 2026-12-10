import { Test, TestingModule } from '@nestjs/testing';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { AwsRdsPostgresqlMonitoringController } from '../db-aws-rds-postgresql/presentation/controllers/AwsRdsPostgresqlMonitoring.controller';
import { JwtAuthGuard } from '@/modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/modules/auth/guards/permissions.guard';

const SEED_ORG_ID = 'a0000000-0000-0000-0000-000000000001';

describe('AwsRdsPostgresqlMonitoringController', () => {
  let controller: AwsRdsPostgresqlMonitoringController;
  let commandBus: CommandBus;
  let queryBus: QueryBus;

  const mockCommandBus = { execute: jest.fn() };
  const mockQueryBus = { execute: jest.fn() };
  const mockRequest = { user: { organizationId: SEED_ORG_ID } };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AwsRdsPostgresqlMonitoringController],
      providers: [
        { provide: CommandBus, useValue: mockCommandBus },
        { provide: QueryBus, useValue: mockQueryBus },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(PermissionsGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AwsRdsPostgresqlMonitoringController>(AwsRdsPostgresqlMonitoringController);
    commandBus = module.get(CommandBus);
    queryBus = module.get(QueryBus);

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('health', () => {
    it('should return health status', async () => {
      const result = await controller.health();
      expect(result.status).toBe('ok');
      expect(result.module).toBe('db-aws-rds-postgresql');
      expect(result.timestamp).toBeDefined();
    });
  });

  describe('getOverview', () => {
    it('should execute GetOverviewQuery with date range', async () => {
      const overviewResult = { totalInstances: 5 };
      mockQueryBus.execute.mockResolvedValue(overviewResult);

      const result = await controller.getOverview(mockRequest, { start: '2025-01-01T00:00:00Z', end: '2025-01-02T00:00:00Z' });

      expect(mockQueryBus.execute).toHaveBeenCalledTimes(1);
      const query = mockQueryBus.execute.mock.calls[0][0];
      expect(query.organizationId).toBe(SEED_ORG_ID);
      expect(query.timeStart).toBeInstanceOf(Date);
      expect(query.timeEnd).toBeInstanceOf(Date);
      expect(result).toEqual(overviewResult);
    });

    it('should execute GetOverviewQuery without date range', async () => {
      const overviewResult = { totalInstances: 0 };
      mockQueryBus.execute.mockResolvedValue(overviewResult);

      const result = await controller.getOverview(mockRequest, {});

      expect(mockQueryBus.execute).toHaveBeenCalledTimes(1);
      const query = mockQueryBus.execute.mock.calls[0][0];
      expect(query.timeStart).toBeUndefined();
      expect(query.timeEnd).toBeUndefined();
      expect(result).toEqual(overviewResult);
    });
  });

  describe('listCredentials', () => {
    it('should execute GetCredentialsQuery with pagination', async () => {
      const credResult = { credentials: [], total: 0, page: 1, limit: 10 };
      mockQueryBus.execute.mockResolvedValue(credResult);

      const result = await controller.listCredentials(mockRequest, '1', '10');

      const query = mockQueryBus.execute.mock.calls[0][0];
      expect(query.organizationId).toBe(SEED_ORG_ID);
      expect(query.page).toBe(1);
      expect(query.limit).toBe(10);
      expect(result).toEqual(credResult);
    });

    it('should execute GetCredentialsQuery without pagination', async () => {
      mockQueryBus.execute.mockResolvedValue({ credentials: [], total: 0 });

      await controller.listCredentials(mockRequest);

      const query = mockQueryBus.execute.mock.calls[0][0];
      expect(query.page).toBeUndefined();
      expect(query.limit).toBeUndefined();
    });
  });

  describe('createCredential', () => {
    it('should execute CreateCredentialCommand', async () => {
      const dto = {
        name: 'Test Cred',
        credentialType: 'access_key' as const,
        accessKeyId: 'AKID',
        secretAccessKey: 'secret',
        roleArn: 'arn:aws:iam::123:role/role',
        externalId: 'ext',
        region: 'us-east-1',
        workspaceId: 'ws-1',
      };
      mockCommandBus.execute.mockResolvedValue({ id: 'cred-id' });

      const result = await controller.createCredential(mockRequest, dto);

      const cmd = mockCommandBus.execute.mock.calls[0][0];
      expect(cmd.organizationId).toBe(SEED_ORG_ID);
      expect(cmd.name).toBe('Test Cred');
      expect(cmd.credentialType).toBe('access_key');
      expect(cmd.accessKeyId).toBe('AKID');
      expect(cmd.secretAccessKey).toBe('secret');
      expect(cmd.roleArn).toBe('arn:aws:iam::123:role/role');
      expect(cmd.externalId).toBe('ext');
      expect(cmd.region).toBe('us-east-1');
      expect(cmd.workspaceId).toBe('ws-1');
      expect(result).toEqual({ id: 'cred-id' });
    });
  });

  describe('getCredential', () => {
    it('should execute GetCredentialByIdQuery', async () => {
      const credResult = { id: 'cred-1', credentialName: 'Cred' };
      mockQueryBus.execute.mockResolvedValue(credResult);

      const result = await controller.getCredential(mockRequest, 'cred-1');

      const query = mockQueryBus.execute.mock.calls[0][0];
      expect(query.credentialId).toBe('cred-1');
      expect(query.organizationId).toBe(SEED_ORG_ID);
      expect(result).toEqual(credResult);
    });
  });

  describe('updateCredential', () => {
    it('should execute UpdateCredentialCommand', async () => {
      const dto = {
        name: 'Updated',
        accessKeyId: 'AKID2',
        secretAccessKey: 'new-secret',
        roleArn: 'arn:new',
        externalId: 'ext2',
        region: 'us-west-2',
      };
      mockCommandBus.execute.mockResolvedValue({ id: 'cred-1' });

      const result = await controller.updateCredential(mockRequest, 'cred-1', dto);

      const cmd = mockCommandBus.execute.mock.calls[0][0];
      expect(cmd.credentialId).toBe('cred-1');
      expect(cmd.organizationId).toBe(SEED_ORG_ID);
      expect(cmd.name).toBe('Updated');
      expect(cmd.accessKeyId).toBe('AKID2');
      expect(cmd.secretAccessKey).toBe('new-secret');
      expect(cmd.roleArn).toBe('arn:new');
      expect(cmd.externalId).toBe('ext2');
      expect(cmd.region).toBe('us-west-2');
      expect(result).toEqual({ id: 'cred-1' });
    });
  });

  describe('deleteCredential', () => {
    it('should execute DeleteCredentialCommand', async () => {
      mockCommandBus.execute.mockResolvedValue({ deleted: true });

      const result = await controller.deleteCredential(mockRequest, 'cred-1');

      const cmd = mockCommandBus.execute.mock.calls[0][0];
      expect(cmd.credentialId).toBe('cred-1');
      expect(cmd.organizationId).toBe(SEED_ORG_ID);
      expect(result).toEqual({ deleted: true });
    });
  });

  describe('validateCredential', () => {
    it('should execute ValidateCredentialCommand', async () => {
      mockCommandBus.execute.mockResolvedValue({ isValid: true, accountId: '123' });

      const result = await controller.validateCredential(mockRequest, 'cred-1');

      const cmd = mockCommandBus.execute.mock.calls[0][0];
      expect(cmd.credentialId).toBe('cred-1');
      expect(cmd.organizationId).toBe(SEED_ORG_ID);
      expect(result).toEqual({ isValid: true, accountId: '123' });
    });
  });

  describe('listInstances', () => {
    it('should execute GetInstancesQuery with all filters', async () => {
      mockQueryBus.execute.mockResolvedValue({ instances: [], total: 0 });

      await controller.listInstances(mockRequest, 'available', '15.4', 'us-east-1', '1', '10');

      const query = mockQueryBus.execute.mock.calls[0][0];
      expect(query.organizationId).toBe(SEED_ORG_ID);
      expect(query.status).toBe('available');
      expect(query.engineVersion).toBe('15.4');
      expect(query.region).toBe('us-east-1');
      expect(query.page).toBe(1);
      expect(query.limit).toBe(10);
    });

    it('should execute GetInstancesQuery without filters', async () => {
      mockQueryBus.execute.mockResolvedValue({ instances: [], total: 0 });

      await controller.listInstances(mockRequest);

      const query = mockQueryBus.execute.mock.calls[0][0];
      expect(query.status).toBeUndefined();
      expect(query.engineVersion).toBeUndefined();
      expect(query.region).toBeUndefined();
      expect(query.page).toBeUndefined();
      expect(query.limit).toBeUndefined();
    });
  });

  describe('discoverInstances', () => {
    it('should execute DiscoverInstancesQuery', async () => {
      const dto = { credentialId: 'cred-1' };
      mockQueryBus.execute.mockResolvedValue({ candidates: [] });

      await controller.discoverInstances(mockRequest, dto);

      const query = mockQueryBus.execute.mock.calls[0][0];
      expect(query.organizationId).toBe(SEED_ORG_ID);
      expect(query.credentialId).toBe('cred-1');
    });
  });

  describe('registerInstance', () => {
    it('should execute RegisterInstanceCommand', async () => {
      const dto = {
        credentialId: 'cred-1',
        dbInstanceIdentifier: 'my-db',
        displayName: 'My DB',
        agentConnectionId: 'conn-1',
        workspaceId: 'ws-1',
      };
      mockCommandBus.execute.mockResolvedValue({ id: 'inst-1' });

      const result = await controller.registerInstance(mockRequest, dto);

      const cmd = mockCommandBus.execute.mock.calls[0][0];
      expect(cmd.organizationId).toBe(SEED_ORG_ID);
      expect(cmd.credentialId).toBe('cred-1');
      expect(cmd.dbInstanceIdentifier).toBe('my-db');
      expect(cmd.displayName).toBe('My DB');
      expect(cmd.agentConnectionId).toBe('conn-1');
      expect(cmd.workspaceId).toBe('ws-1');
      expect(result).toEqual({ id: 'inst-1' });
    });
  });

  describe('getInstance', () => {
    it('should execute GetInstanceByIdQuery', async () => {
      mockQueryBus.execute.mockResolvedValue({ id: 'inst-1' });

      const result = await controller.getInstance(mockRequest, 'inst-1');

      const query = mockQueryBus.execute.mock.calls[0][0];
      expect(query.instanceId).toBe('inst-1');
      expect(query.organizationId).toBe(SEED_ORG_ID);
      expect(result).toEqual({ id: 'inst-1' });
    });
  });

  describe('updateInstance', () => {
    it('should execute UpdateInstanceCommand', async () => {
      const dto = { displayName: 'New Name', collectionEnabled: true, agentConnectionId: 'conn-2' };
      mockCommandBus.execute.mockResolvedValue({ id: 'inst-1' });

      const result = await controller.updateInstance(mockRequest, 'inst-1', dto);

      const cmd = mockCommandBus.execute.mock.calls[0][0];
      expect(cmd.instanceId).toBe('inst-1');
      expect(cmd.organizationId).toBe(SEED_ORG_ID);
      expect(cmd.displayName).toBe('New Name');
      expect(cmd.collectionEnabled).toBe(true);
      expect(cmd.agentConnectionId).toBe('conn-2');
      expect(result).toEqual({ id: 'inst-1' });
    });
  });

  describe('deleteInstance', () => {
    it('should execute DeleteInstanceCommand', async () => {
      mockCommandBus.execute.mockResolvedValue({ deleted: true });

      const result = await controller.deleteInstance(mockRequest, 'inst-1');

      const cmd = mockCommandBus.execute.mock.calls[0][0];
      expect(cmd.instanceId).toBe('inst-1');
      expect(cmd.organizationId).toBe(SEED_ORG_ID);
      expect(result).toEqual({ deleted: true });
    });
  });

  describe('getMetrics', () => {
    it('should execute GetMetricsQuery with metricNames and date range', async () => {
      const dto = { metricNames: 'CPUUtilization,DatabaseConnections', start: '2025-01-01T00:00:00Z', end: '2025-01-01T01:00:00Z', step: '1m' as const, source: 'cloudwatch' };
      mockQueryBus.execute.mockResolvedValue({ series: [] });

      const result = await controller.getMetrics(mockRequest, 'inst-1', dto);

      const query = mockQueryBus.execute.mock.calls[0][0];
      expect(query.instanceId).toBe('inst-1');
      expect(query.organizationId).toBe(SEED_ORG_ID);
      expect(query.metricNames).toEqual(['CPUUtilization', 'DatabaseConnections']);
      expect(query.from).toBeInstanceOf(Date);
      expect(query.to).toBeInstanceOf(Date);
      expect(query.step).toBe('1m');
      expect(query.source).toBe('cloudwatch');
      expect(result).toEqual({ series: [] });
    });

    it('should execute GetMetricsQuery without optional params using defaults', async () => {
      const dto = {};
      mockQueryBus.execute.mockResolvedValue({ series: [] });

      await controller.getMetrics(mockRequest, 'inst-1', dto);

      const query = mockQueryBus.execute.mock.calls[0][0];
      expect(query.metricNames).toEqual([]);
      expect(query.from).toBeInstanceOf(Date);
      expect(query.to).toBeInstanceOf(Date);
      expect(query.step).toBe('1m');
      expect(query.source).toBeUndefined();
    });

    it('should handle empty metricNames string', async () => {
      const dto = { metricNames: '' };
      mockQueryBus.execute.mockResolvedValue({ series: [] });

      await controller.getMetrics(mockRequest, 'inst-1', dto);

      const query = mockQueryBus.execute.mock.calls[0][0];
      expect(query.metricNames).toEqual([]);
    });

    it('should filter out empty strings from metricNames', async () => {
      const dto = { metricNames: 'CPUUtilization,,DatabaseConnections,' };
      mockQueryBus.execute.mockResolvedValue({ series: [] });

      await controller.getMetrics(mockRequest, 'inst-1', dto);

      const query = mockQueryBus.execute.mock.calls[0][0];
      expect(query.metricNames).toEqual(['CPUUtilization', 'DatabaseConnections']);
    });
  });

  describe('getQueries', () => {
    it('should execute GetQueriesQuery with all parameters', async () => {
      const dto = {
        page: 1,
        limit: 10,
        sortBy: 'totalExecTimeMs',
        sortOrder: 'desc' as const,
        timeStart: '2025-01-01T00:00:00Z',
        timeEnd: '2025-01-01T01:00:00Z',
        minLatencyMs: 100,
        databaseName: 'mydb',
        user: 'admin',
      };
      mockQueryBus.execute.mockResolvedValue({ queries: [] });

      const result = await controller.getQueries(mockRequest, 'inst-1', dto);

      const query = mockQueryBus.execute.mock.calls[0][0];
      expect(query.instanceId).toBe('inst-1');
      expect(query.organizationId).toBe(SEED_ORG_ID);
      expect(query.page).toBe(1);
      expect(query.limit).toBe(10);
      expect(query.sortBy).toBe('totalExecTimeMs');
      expect(query.sortOrder).toBe('desc');
      expect(query.timeStart).toBeInstanceOf(Date);
      expect(query.timeEnd).toBeInstanceOf(Date);
      expect(query.minLatencyMs).toBe(100);
      expect(query.databaseName).toBe('mydb');
      expect(query.user).toBe('admin');
    });

    it('should execute GetQueriesQuery without optional params', async () => {
      const dto = {};
      mockQueryBus.execute.mockResolvedValue({ queries: [] });

      await controller.getQueries(mockRequest, 'inst-1', dto);

      const query = mockQueryBus.execute.mock.calls[0][0];
      expect(query.timeStart).toBeUndefined();
      expect(query.timeEnd).toBeUndefined();
      expect(query.page).toBeUndefined();
      expect(query.limit).toBeUndefined();
    });
  });

  describe('getSlowQueries', () => {
    it('should execute GetSlowQueriesQuery with parameters', async () => {
      const dto = {
        timeStart: '2025-01-01T00:00:00Z',
        timeEnd: '2025-01-01T01:00:00Z',
        minLatencyMs: 500,
        databaseName: 'mydb',
        user: 'admin',
        page: 1,
        limit: 20,
      };
      mockQueryBus.execute.mockResolvedValue({ slow_queries: [] });

      const result = await controller.getSlowQueries(mockRequest, 'inst-1', dto);

      const query = mockQueryBus.execute.mock.calls[0][0];
      expect(query.instanceId).toBe('inst-1');
      expect(query.organizationId).toBe(SEED_ORG_ID);
      expect(query.timeStart).toBeInstanceOf(Date);
      expect(query.timeEnd).toBeInstanceOf(Date);
      expect(query.minQueryTimeMs).toBe(500);
      expect(query.databaseName).toBe('mydb');
      expect(query.user).toBe('admin');
      expect(query.page).toBe(1);
      expect(query.limit).toBe(20);
    });

    it('should pass undefined for logLevel and null time params', async () => {
      const dto = {};
      mockQueryBus.execute.mockResolvedValue({ slow_queries: [] });

      await controller.getSlowQueries(mockRequest, 'inst-1', dto);

      const query = mockQueryBus.execute.mock.calls[0][0];
      expect(query.timeStart).toBeUndefined();
      expect(query.timeEnd).toBeUndefined();
    });
  });

  describe('getEvents', () => {
    it('should execute GetEventsQuery with parameters', async () => {
      const dto = {
        eventCategory: 'backup',
        timeStart: '2025-01-01T00:00:00Z',
        timeEnd: '2025-01-01T01:00:00Z',
        page: 1,
        limit: 10,
      };
      mockQueryBus.execute.mockResolvedValue({ events: [] });

      const result = await controller.getEvents(mockRequest, 'inst-1', dto);

      const query = mockQueryBus.execute.mock.calls[0][0];
      expect(query.instanceId).toBe('inst-1');
      expect(query.organizationId).toBe(SEED_ORG_ID);
      expect(query.eventCategory).toBe('backup');
      expect(query.timeStart).toBeInstanceOf(Date);
      expect(query.timeEnd).toBeInstanceOf(Date);
      expect(query.page).toBe(1);
      expect(query.limit).toBe(10);
    });

    it('should execute GetEventsQuery without optional params', async () => {
      const dto = {};
      mockQueryBus.execute.mockResolvedValue({ events: [] });

      await controller.getEvents(mockRequest, 'inst-1', dto);

      const query = mockQueryBus.execute.mock.calls[0][0];
      expect(query.eventCategory).toBeUndefined();
      expect(query.timeStart).toBeUndefined();
      expect(query.timeEnd).toBeUndefined();
    });
  });

  describe('getPerformanceInsights', () => {
    it('should execute GetPerformanceInsightsQuery with date range', async () => {
      const dto = { start: '2025-01-01T00:00:00Z', end: '2025-01-01T01:00:00Z', dimensionGroup: 'db.sql' };
      mockQueryBus.execute.mockResolvedValue({ dbLoad: [] });

      const result = await controller.getPerformanceInsights(mockRequest, 'inst-1', dto);

      const query = mockQueryBus.execute.mock.calls[0][0];
      expect(query.instanceId).toBe('inst-1');
      expect(query.organizationId).toBe(SEED_ORG_ID);
      expect(query.from).toBeInstanceOf(Date);
      expect(query.to).toBeInstanceOf(Date);
      expect(query.dimensionGroup).toBe('db.sql');
    });

    it('should use default date range when not provided', async () => {
      const dto = {};
      mockQueryBus.execute.mockResolvedValue({ dbLoad: [] });

      await controller.getPerformanceInsights(mockRequest, 'inst-1', dto);

      const query = mockQueryBus.execute.mock.calls[0][0];
      expect(query.from).toBeInstanceOf(Date);
      expect(query.to).toBeInstanceOf(Date);
      expect(query.from.getTime()).toBeLessThan(query.to.getTime());
    });
  });

  describe('getReplicas', () => {
    it('should execute GetReplicasQuery', async () => {
      mockQueryBus.execute.mockResolvedValue({ replicas: [], totalReplicas: 0 });

      const result = await controller.getReplicas(mockRequest, 'inst-1');

      const query = mockQueryBus.execute.mock.calls[0][0];
      expect(query.instanceId).toBe('inst-1');
      expect(query.organizationId).toBe(SEED_ORG_ID);
      expect(result).toEqual({ replicas: [], totalReplicas: 0 });
    });
  });

  describe('runAiAnalysis', () => {
    it('should execute AiAnalysisCommand', async () => {
      mockCommandBus.execute.mockResolvedValue({ summary: 'ok', issues: [], recommendations: [] });

      const result = await controller.runAiAnalysis(mockRequest, 'inst-1');

      const cmd = mockCommandBus.execute.mock.calls[0][0];
      expect(cmd.instanceId).toBe('inst-1');
      expect(cmd.organizationId).toBe(SEED_ORG_ID);
      expect(result).toEqual({ summary: 'ok', issues: [], recommendations: [] });
    });
  });
});
