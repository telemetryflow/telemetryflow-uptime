import { Test, TestingModule } from '@nestjs/testing';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { AuroraClusterController } from '../db-aws-rds-aurora/presentation/controllers/AuroraCluster.controller';
import { AuroraPerformanceInsightsController } from '../db-aws-rds-aurora/presentation/controllers/AuroraPerformanceInsights.controller';
import { AuroraIngestController } from '../db-aws-rds-aurora/presentation/controllers/AuroraIngest.controller';
import { AuroraMetricsController } from '../db-aws-rds-aurora/presentation/controllers/AuroraMetrics.controller';
import { AuroraServerlessController } from '../db-aws-rds-aurora/presentation/controllers/AuroraServerless.controller';
import { AuroraGlobalController } from '../db-aws-rds-aurora/presentation/controllers/AuroraGlobal.controller';
import { AuroraFeaturesController } from '../db-aws-rds-aurora/presentation/controllers/AuroraFeatures.controller';
import { AuroraEventsController } from '../db-aws-rds-aurora/presentation/controllers/AuroraEvents.controller';
import { JwtAuthGuard } from '@/modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/modules/auth/guards/permissions.guard';
import { ApiKeyGuard } from '@/modules/api-keys/guards/ApiKey.guard';

const mockRequest = { user: { organizationId: 'a0000000-0000-0000-0000-000000000001' } };

function createModuleWithGuards(controllers: any[]) {
  return Test.createTestingModule({
    controllers,
    providers: [
      { provide: CommandBus, useValue: { execute: jest.fn() } },
      { provide: QueryBus, useValue: { execute: jest.fn() } },
    ],
  })
    .overrideGuard(JwtAuthGuard).useValue({ canActivate: () => true })
    .overrideGuard(PermissionsGuard).useValue({ canActivate: () => true })
    .overrideGuard(ApiKeyGuard).useValue({ canActivate: () => true })
    .compile();
}

describe('Aurora Controllers', () => {
  describe('AuroraClusterController', () => {
    let controller: AuroraClusterController;
    let commandBus: jest.Mocked<CommandBus>;
    let queryBus: jest.Mocked<QueryBus>;

    beforeEach(async () => {
      const module = await createModuleWithGuards([AuroraClusterController]);
      controller = module.get(AuroraClusterController);
      commandBus = module.get(CommandBus);
      queryBus = module.get(QueryBus);
    });

    it('should be defined', () => {
      expect(controller).toBeDefined();
    });

    describe('GET /clusters', () => {
      it('should list clusters without filters', async () => {
        queryBus.execute.mockResolvedValue({ clusters: [], total: 0 });
        const result = await controller.listClusters(mockRequest);
        expect(queryBus.execute).toHaveBeenCalledTimes(1);
        expect(result).toEqual({ clusters: [], total: 0 });
      });

      it('should list clusters with all filters', async () => {
        queryBus.execute.mockResolvedValue({ clusters: [], total: 0 });
        const result = await controller.listClusters(mockRequest, 'aurora-mysql', 'available', '1', '10');
        expect(queryBus.execute).toHaveBeenCalledTimes(1);
      });

      it('should list clusters with partial filters', async () => {
        queryBus.execute.mockResolvedValue({ clusters: [], total: 0 });
        const result = await controller.listClusters(mockRequest, undefined, 'available');
        expect(queryBus.execute).toHaveBeenCalledTimes(1);
      });
    });

    describe('POST /clusters', () => {
      it('should register cluster with all fields', async () => {
        commandBus.execute.mockResolvedValue({ id: 'cluster-1' });
        const dto = {
          organizationId: 'a0000000-0000-0000-0000-000000000001',
          clusterIdentifier: 'aurora-cluster-1',
          engineType: 'aurora-mysql',
          engineVersion: '8.0.mysql_aurora.3.02.0',
          awsRegion: 'us-east-1',
          credentialReference: 'cred-ref',
          collectionIntervalSeconds: 60,
          performanceInsightsEnabled: true,
          isServerlessV2: true,
          minAcu: 0.5,
          maxAcu: 4,
          isGlobalDatabase: false,
          workspaceId: 'ws-001',
        };
        const result = await controller.registerCluster(mockRequest, dto as any);
        expect(commandBus.execute).toHaveBeenCalledTimes(1);
        expect(result).toEqual({ id: 'cluster-1' });
      });

      it('should register cluster using getOrgId when dto.organizationId is undefined', async () => {
        commandBus.execute.mockResolvedValue({ id: 'cluster-2' });
        const dto = {
          clusterIdentifier: 'aurora-cluster-2',
          engineType: 'aurora-postgresql',
        };
        await controller.registerCluster(mockRequest, dto as any);
        expect(commandBus.execute).toHaveBeenCalledTimes(1);
        const cmdArg = commandBus.execute.mock.calls[0][0] as any;
        expect(cmdArg.organizationId).toBe('a0000000-0000-0000-0000-000000000001');
      });

      it('should IGNORE a client-supplied dto.organizationId and always use the JWT org (tenant isolation)', async () => {
        commandBus.execute.mockResolvedValue({ id: 'cluster-3' });
        const dto = {
          organizationId: 'org-from-dto',
          clusterIdentifier: 'aurora-cluster-3',
          engineType: 'aurora-mysql',
        };
        await controller.registerCluster(mockRequest, dto as any);
        const cmdArg = commandBus.execute.mock.calls[0][0] as any;
        // Cross-tenant write guard: the body org must NOT override the JWT org.
        expect(cmdArg.organizationId).toBe('a0000000-0000-0000-0000-000000000001');
      });
    });

    describe('GET /clusters/:id', () => {
      it('should get cluster by id', async () => {
        queryBus.execute.mockResolvedValue({ id: 'cluster-1', clusterIdentifier: 'test' });
        const result = await controller.getCluster(mockRequest, 'cluster-1');
        expect(queryBus.execute).toHaveBeenCalledTimes(1);
        expect(result).toEqual({ id: 'cluster-1', clusterIdentifier: 'test' });
      });
    });

    describe('PATCH /clusters/:id', () => {
      it('should update cluster', async () => {
        commandBus.execute.mockResolvedValue({ id: 'cluster-1', updated: true });
        const dto = {
          engineVersion: '8.0.mysql_aurora.3.03.0',
          collectionIntervalSeconds: 30,
          performanceInsightsEnabled: true,
          enhancedMonitoringEnabled: true,
          minAcu: 1,
          maxAcu: 8,
          deletionProtection: false,
        };
        const result = await controller.updateCluster(mockRequest, 'cluster-1', dto as any);
        expect(commandBus.execute).toHaveBeenCalledTimes(1);
      });

      it('should update cluster with partial dto', async () => {
        commandBus.execute.mockResolvedValue({ id: 'cluster-1' });
        const dto = { deletionProtection: true };
        await controller.updateCluster(mockRequest, 'cluster-1', dto as any);
        expect(commandBus.execute).toHaveBeenCalledTimes(1);
      });
    });

    describe('DELETE /clusters/:id', () => {
      it('should deregister cluster', async () => {
        commandBus.execute.mockResolvedValue(undefined);
        const result = await controller.deregisterCluster(mockRequest, 'cluster-1');
        expect(commandBus.execute).toHaveBeenCalledTimes(1);
        expect(result).toBeUndefined();
      });
    });

    describe('GET /clusters/:id/topology', () => {
      it('should get cluster topology', async () => {
        queryBus.execute.mockResolvedValue({ writer: {}, readers: [] });
        const result = await controller.getTopology(mockRequest, 'cluster-1');
        expect(queryBus.execute).toHaveBeenCalledTimes(1);
        expect(result).toEqual({ writer: {}, readers: [] });
      });
    });
  });

  describe('AuroraPerformanceInsightsController', () => {
    let controller: AuroraPerformanceInsightsController;
    let queryBus: jest.Mocked<QueryBus>;

    beforeEach(async () => {
      const module = await createModuleWithGuards([AuroraPerformanceInsightsController]);
      controller = module.get(AuroraPerformanceInsightsController);
      queryBus = module.get(QueryBus);
    });

    it('should be defined', () => {
      expect(controller).toBeDefined();
    });

    describe('GET /clusters/:id/performance-insights', () => {
      it('should return cluster overview with time range', async () => {
        const clusterData = { id: 'cluster-1', clusterIdentifier: 'test' };
        queryBus.execute.mockResolvedValue(clusterData);
        const result = await controller.getOverview(mockRequest, 'cluster-1', '2026-01-01T00:00:00Z', '2026-01-02T00:00:00Z');
        expect(result).toHaveProperty('id', 'cluster-1');
        expect(result).toHaveProperty('performanceInsightsTimeRange');
        expect(result!.performanceInsightsTimeRange.from).toBe('2026-01-01T00:00:00.000Z');
        expect(result!.performanceInsightsTimeRange.to).toBe('2026-01-02T00:00:00.000Z');
      });

      it('should return null when cluster not found', async () => {
        queryBus.execute.mockResolvedValue(null);
        const result = await controller.getOverview(mockRequest, 'cluster-999');
        expect(result).toBeNull();
      });

      it('should use default time range when from/to not provided', async () => {
        queryBus.execute.mockResolvedValue({ id: 'cluster-1' });
        const result = await controller.getOverview(mockRequest, 'cluster-1');
        expect(result).toHaveProperty('performanceInsightsTimeRange');
        expect(result!.performanceInsightsTimeRange.from).toBeDefined();
        expect(result!.performanceInsightsTimeRange.to).toBeDefined();
      });
    });

    describe('GET /clusters/:id/performance-insights/top-sql', () => {
      it('should get top SQL queries', async () => {
        queryBus.execute.mockResolvedValue({ queries: [] });
        const result = await controller.getTopSQL(mockRequest, 'cluster-1', '2026-01-01T00:00:00Z', '2026-01-02T00:00:00Z', '10');
        expect(queryBus.execute).toHaveBeenCalledTimes(1);
      });

      it('should use default limit when not provided', async () => {
        queryBus.execute.mockResolvedValue({ queries: [] });
        await controller.getTopSQL(mockRequest, 'cluster-1', '2026-01-01T00:00:00Z', '2026-01-02T00:00:00Z');
        expect(queryBus.execute).toHaveBeenCalledTimes(1);
      });

      it('should use default time range when not provided', async () => {
        queryBus.execute.mockResolvedValue({ queries: [] });
        await controller.getTopSQL(mockRequest, 'cluster-1');
        expect(queryBus.execute).toHaveBeenCalledTimes(1);
      });
    });

    describe('GET /clusters/:id/performance-insights/wait-events', () => {
      it('should get wait events', async () => {
        queryBus.execute.mockResolvedValue({ events: [] });
        const result = await controller.getWaitEvents(mockRequest, 'cluster-1', '2026-01-01T00:00:00Z', '2026-01-02T00:00:00Z');
        expect(queryBus.execute).toHaveBeenCalledTimes(1);
      });

      it('should use default time range', async () => {
        queryBus.execute.mockResolvedValue({ events: [] });
        await controller.getWaitEvents(mockRequest, 'cluster-1');
        expect(queryBus.execute).toHaveBeenCalledTimes(1);
      });
    });
  });

  describe('AuroraIngestController', () => {
    let controller: AuroraIngestController;
    let commandBus: jest.Mocked<CommandBus>;

    beforeEach(async () => {
      const module = await createModuleWithGuards([AuroraIngestController]);
      controller = module.get(AuroraIngestController);
      commandBus = module.get(CommandBus);
    });

    it('should be defined', () => {
      expect(controller).toBeDefined();
    });

    describe('POST /aurora/metrics/ingest', () => {
      it('should ingest metrics with all fields', async () => {
        commandBus.execute.mockResolvedValue({ accepted: true });
        const dto = {
          organization_id: 'a0000000-0000-0000-0000-000000000001',
          workspace_id: 'ws-001',
          metrics: [
            {
              cluster_identifier: 'cluster-1',
              instance_identifier: 'inst-1',
              metric_name: 'CPUUtilization',
              metric_category: 'compute',
              value: 75.5,
              unit: 'Percent',
              dimensions: { az: 'us-east-1a' },
            },
          ],
        };
        const result = await controller.ingestMetrics(dto as any);
        expect(commandBus.execute).toHaveBeenCalledTimes(1);
        expect(result).toEqual({ accepted: true });
      });

      it('should map metrics with defaults for optional fields', async () => {
        commandBus.execute.mockResolvedValue({ accepted: true });
        const dto = {
          organization_id: 'a0000000-0000-0000-0000-000000000001',
          metrics: [
            {
              cluster_identifier: 'cluster-1',
              metric_name: 'FreeableMemory',
              value: 1024,
            },
          ],
        };
        await controller.ingestMetrics(dto as any);
        const cmdArg = commandBus.execute.mock.calls[0][0] as any;
        expect(cmdArg.metrics[0].instanceIdentifier).toBe('');
        expect(cmdArg.metrics[0].metricCategory).toBe('aurora');
        expect(cmdArg.metrics[0].unit).toBe('None');
        expect(cmdArg.metrics[0].dimensions).toEqual({});
      });

      it('should handle empty workspace_id', async () => {
        commandBus.execute.mockResolvedValue({ accepted: true });
        const dto = {
          organization_id: 'a0000000-0000-0000-0000-000000000001',
          metrics: [
            {
              cluster_identifier: 'cluster-1',
              metric_name: 'CPUUtilization',
              value: 50,
            },
          ],
        };
        await controller.ingestMetrics(dto as any);
        const cmdArg = commandBus.execute.mock.calls[0][0] as any;
        expect(cmdArg.workspaceId).toBe('');
      });

      it('should handle multiple metrics', async () => {
        commandBus.execute.mockResolvedValue({ accepted: true });
        const dto = {
          organization_id: 'a0000000-0000-0000-0000-000000000001',
          metrics: [
            { cluster_identifier: 'c1', metric_name: 'm1', value: 1 },
            { cluster_identifier: 'c2', metric_name: 'm2', value: 2 },
          ],
        };
        await controller.ingestMetrics(dto as any);
        const cmdArg = commandBus.execute.mock.calls[0][0] as any;
        expect(cmdArg.metrics).toHaveLength(2);
      });
    });
  });

  describe('AuroraMetricsController', () => {
    let controller: AuroraMetricsController;
    let queryBus: jest.Mocked<QueryBus>;

    beforeEach(async () => {
      const module = await createModuleWithGuards([AuroraMetricsController]);
      controller = module.get(AuroraMetricsController);
      queryBus = module.get(QueryBus);
    });

    it('should be defined', () => {
      expect(controller).toBeDefined();
    });

    describe('GET /clusters/:id/metrics', () => {
      it('should get cluster metrics', async () => {
        queryBus.execute.mockResolvedValue({ metrics: [] });
        const dto = {
          metric_names: 'CPUUtilization,FreeableMemory',
          from: '2026-01-01T00:00:00Z',
          to: '2026-01-02T00:00:00Z',
          interval: '1h',
        };
        const result = await controller.getClusterMetrics(mockRequest, 'cluster-1', dto as any);
        expect(queryBus.execute).toHaveBeenCalledTimes(1);
      });

      it('should use defaults when no dto fields provided', async () => {
        queryBus.execute.mockResolvedValue({ metrics: [] });
        const dto = {};
        await controller.getClusterMetrics(mockRequest, 'cluster-1', dto as any);
        expect(queryBus.execute).toHaveBeenCalledTimes(1);
      });

      it('should parse comma-separated metric names', async () => {
        queryBus.execute.mockResolvedValue({ metrics: [] });
        const dto = { metric_names: 'm1,m2,m3' };
        await controller.getClusterMetrics(mockRequest, 'cluster-1', dto as any);
        expect(queryBus.execute).toHaveBeenCalledTimes(1);
      });
    });

    describe('GET /clusters/:id/metrics/instances/:instanceId', () => {
      it('should get instance metrics', async () => {
        queryBus.execute.mockResolvedValue({ metrics: [] });
        const dto = {
          metric_names: 'CPUUtilization',
          from: '2026-01-01T00:00:00Z',
          to: '2026-01-02T00:00:00Z',
          interval: '1m',
        };
        const result = await controller.getInstanceMetrics(mockRequest, 'cluster-1', 'inst-1', dto as any);
        expect(queryBus.execute).toHaveBeenCalledTimes(1);
      });

      it('should use defaults for instance metrics', async () => {
        queryBus.execute.mockResolvedValue({ metrics: [] });
        const dto = {};
        await controller.getInstanceMetrics(mockRequest, 'cluster-1', 'inst-1', dto as any);
        expect(queryBus.execute).toHaveBeenCalledTimes(1);
      });
    });
  });

  describe('AuroraServerlessController', () => {
    let controller: AuroraServerlessController;
    let queryBus: jest.Mocked<QueryBus>;

    beforeEach(async () => {
      const module = await createModuleWithGuards([AuroraServerlessController]);
      controller = module.get(AuroraServerlessController);
      queryBus = module.get(QueryBus);
    });

    it('should be defined', () => {
      expect(controller).toBeDefined();
    });

    it('should get ACU capacity', async () => {
      queryBus.execute.mockResolvedValue({ minAcu: 0.5, maxAcu: 4, currentAcu: 2.5 });
      const result = await controller.getCapacity(mockRequest, 'cluster-1');
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
      expect(result).toEqual({ minAcu: 0.5, maxAcu: 4, currentAcu: 2.5 });
    });
  });

  describe('AuroraGlobalController', () => {
    let controller: AuroraGlobalController;
    let queryBus: jest.Mocked<QueryBus>;

    beforeEach(async () => {
      const module = await createModuleWithGuards([AuroraGlobalController]);
      controller = module.get(AuroraGlobalController);
      queryBus = module.get(QueryBus);
    });

    it('should be defined', () => {
      expect(controller).toBeDefined();
    });

    it('should get global database status', async () => {
      queryBus.execute.mockResolvedValue({ isGlobal: true, primaryRegion: 'us-east-1' });
      const result = await controller.getGlobalStatus(mockRequest, 'cluster-1');
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('AuroraFeaturesController', () => {
    let controller: AuroraFeaturesController;
    let queryBus: jest.Mocked<QueryBus>;

    beforeEach(async () => {
      const module = await createModuleWithGuards([AuroraFeaturesController]);
      controller = module.get(AuroraFeaturesController);
      queryBus = module.get(QueryBus);
    });

    it('should be defined', () => {
      expect(controller).toBeDefined();
    });

    it('should get aurora features', async () => {
      queryBus.execute.mockResolvedValue({ backtrack: true, fastClone: true });
      const result = await controller.getFeatures(mockRequest, 'cluster-1');
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('AuroraEventsController', () => {
    let controller: AuroraEventsController;
    let queryBus: jest.Mocked<QueryBus>;

    beforeEach(async () => {
      const module = await createModuleWithGuards([AuroraEventsController]);
      controller = module.get(AuroraEventsController);
      queryBus = module.get(QueryBus);
    });

    it('should be defined', () => {
      expect(controller).toBeDefined();
    });

    it('should get events with all parameters', async () => {
      queryBus.execute.mockResolvedValue({ events: [] });
      const dto = {
        from: '2026-01-01T00:00:00Z',
        to: '2026-01-02T00:00:00Z',
        event_type: 'failover',
        page: 1,
        limit: 50,
      };
      const result = await controller.getEvents(mockRequest, 'cluster-1', dto as any);
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });

    it('should use default time range', async () => {
      queryBus.execute.mockResolvedValue({ events: [] });
      const dto = {};
      await controller.getEvents(mockRequest, 'cluster-1', dto as any);
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });

    it('should get events with partial parameters', async () => {
      queryBus.execute.mockResolvedValue({ events: [] });
      const dto = { event_type: 'scaling' };
      await controller.getEvents(mockRequest, 'cluster-1', dto as any);
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
    });
  });
});
