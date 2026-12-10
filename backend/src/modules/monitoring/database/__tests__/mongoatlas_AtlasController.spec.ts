import { MongodbAtlasMonitoringController } from '../db-mongodb-atlas/presentation/controllers/MongodbAtlasMonitoring.controller';
import {
  RegisterAtlasConnectionCommand,
  UpdateAtlasConnectionCommand,
  DeleteAtlasConnectionCommand,
  TestAtlasConnectionCommand,
  SyncAtlasClustersCommand,
} from '../db-mongodb-atlas/application/commands';
import {
  ListAtlasConnectionsQuery,
  GetAtlasConnectionQuery,
  GetClusterMetricsQuery,
  GetSlowQueriesQuery,
  GetAtlasAlertsQuery,
  GetBackupSnapshotsQuery,
  GetOverviewStatsQuery,
} from '../db-mongodb-atlas/application/queries';

const SEED_ORG_ID = 'a0000000-0000-0000-0000-000000000001';
const WS_ID = 'w0000000-0000-0000-0000-000000000001';

function createController() {
  const commandBus = { execute: jest.fn() };
  const queryBus = { execute: jest.fn() };
  const controller = new MongodbAtlasMonitoringController(commandBus as any, queryBus as any);
  return { controller, commandBus, queryBus };
}

const mockRequest = (overrides: Record<string, any> = {}) => ({
  user: {
    organizationId: SEED_ORG_ID,
    workspaceId: WS_ID,
    ...overrides,
  },
});

describe('MongodbAtlasMonitoringController', () => {
  let controller: MongodbAtlasMonitoringController;
  let commandBus: any;
  let queryBus: any;

  beforeEach(() => {
    ({ controller, commandBus, queryBus } = createController());
  });

  describe('health', () => {
    it('should return health status', async () => {
      const result = await controller.health();
      expect(result.status).toBe('ok');
      expect(result.module).toBe('db-mongodb-atlas');
      expect(result.timestamp).toBeDefined();
    });
  });

  describe('getOverview', () => {
    it('should execute GetOverviewStatsQuery', async () => {
      queryBus.execute.mockResolvedValue({ totalConnections: 5 });
      const result = await controller.getOverview(mockRequest());
      expect(queryBus.execute).toHaveBeenCalledWith(new GetOverviewStatsQuery(SEED_ORG_ID));
      expect(result).toEqual({ totalConnections: 5 });
    });
  });

  describe('getSummary', () => {
    it('should execute GetOverviewStatsQuery', async () => {
      queryBus.execute.mockResolvedValue({ totalConnections: 3 });
      const result = await controller.getSummary(mockRequest());
      expect(queryBus.execute).toHaveBeenCalledWith(new GetOverviewStatsQuery(SEED_ORG_ID));
      expect(result).toEqual({ totalConnections: 3 });
    });
  });

  describe('listConnections', () => {
    it('should pass page and limit from dto', async () => {
      queryBus.execute.mockResolvedValue({ items: [], total: 0 });
      const dto = { page: 2, limit: 5 };
      await controller.listConnections(mockRequest(), dto);
      expect(queryBus.execute).toHaveBeenCalledWith(new ListAtlasConnectionsQuery(SEED_ORG_ID, 2, 5));
    });

    it('should use undefined when dto fields not set', async () => {
      queryBus.execute.mockResolvedValue({ items: [], total: 0 });
      const dto = {};
      await controller.listConnections(mockRequest(), dto);
      expect(queryBus.execute).toHaveBeenCalledWith(new ListAtlasConnectionsQuery(SEED_ORG_ID, undefined, undefined));
    });
  });

  describe('getConnection', () => {
    it('should execute GetAtlasConnectionQuery', async () => {
      queryBus.execute.mockResolvedValue({ id: 'conn-001' });
      const result = await controller.getConnection(mockRequest(), 'conn-001');
      expect(queryBus.execute).toHaveBeenCalledWith(new GetAtlasConnectionQuery('conn-001', SEED_ORG_ID));
      expect(result).toEqual({ id: 'conn-001' });
    });
  });

  describe('registerConnection', () => {
    it('should execute RegisterAtlasConnectionCommand', async () => {
      commandBus.execute.mockResolvedValue({ id: 'conn-new' });
      const dto = {
        name: 'test-conn',
        publicKey: 'abc12345',
        privateKey: 'priv-key',
        groupId: 'a1b2c3d4e5f6a7b8c9d0e1f2',
        orgId: 'atlas-org',
        workspaceId: WS_ID,
        collectionInterval: 300,
      };
      const result = await controller.registerConnection(mockRequest(), dto);
      expect(commandBus.execute).toHaveBeenCalledWith(
        new RegisterAtlasConnectionCommand(SEED_ORG_ID, WS_ID, 'test-conn', 'abc12345', 'priv-key', 'a1b2c3d4e5f6a7b8c9d0e1f2', 'atlas-org', 300),
      );
      expect(result).toEqual({ id: 'conn-new' });
    });

    it('should use workspaceId from request when dto.workspaceId is undefined', async () => {
      commandBus.execute.mockResolvedValue({ id: 'conn-new' });
      const dto = {
        name: 'test-conn',
        publicKey: 'abc12345',
        privateKey: 'priv-key',
        groupId: 'a1b2c3d4e5f6a7b8c9d0e1f2',
      };
      await controller.registerConnection(mockRequest(), dto);
      expect(commandBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({ workspaceId: WS_ID }),
      );
    });
  });

  describe('updateConnection', () => {
    it('should execute UpdateAtlasConnectionCommand', async () => {
      commandBus.execute.mockResolvedValue({});
      const dto = {
        name: 'updated',
        publicKey: 'newpub',
        privateKey: 'newpriv',
        groupId: 'newgroup',
        collectionInterval: 600,
        status: 'inactive',
      };
      await controller.updateConnection(mockRequest(), 'conn-001', dto);
      expect(commandBus.execute).toHaveBeenCalledWith(
        new UpdateAtlasConnectionCommand('conn-001', SEED_ORG_ID, 'updated', 'newpub', 'newpriv', 'newgroup', 600, 'inactive'),
      );
    });

    it('should pass undefined for unset dto fields', async () => {
      commandBus.execute.mockResolvedValue({});
      const dto = {};
      await controller.updateConnection(mockRequest(), 'conn-001', dto);
      expect(commandBus.execute).toHaveBeenCalledWith(
        new UpdateAtlasConnectionCommand('conn-001', SEED_ORG_ID, undefined, undefined, undefined, undefined, undefined, undefined),
      );
    });
  });

  describe('deleteConnection', () => {
    it('should execute DeleteAtlasConnectionCommand', async () => {
      commandBus.execute.mockResolvedValue(undefined);
      await controller.deleteConnection(mockRequest(), 'conn-001');
      expect(commandBus.execute).toHaveBeenCalledWith(new DeleteAtlasConnectionCommand('conn-001', SEED_ORG_ID));
    });
  });

  describe('testConnection', () => {
    it('should execute TestAtlasConnectionCommand', async () => {
      commandBus.execute.mockResolvedValue({ success: true });
      const result = await controller.testConnection(mockRequest(), 'conn-001');
      expect(commandBus.execute).toHaveBeenCalledWith(new TestAtlasConnectionCommand('conn-001', SEED_ORG_ID));
      expect(result).toEqual({ success: true });
    });
  });

  describe('syncClusters', () => {
    it('should execute SyncAtlasClustersCommand', async () => {
      commandBus.execute.mockResolvedValue({ added: 1 });
      const result = await controller.syncClusters(mockRequest(), 'conn-001');
      expect(commandBus.execute).toHaveBeenCalledWith(new SyncAtlasClustersCommand('conn-001', SEED_ORG_ID));
      expect(result).toEqual({ added: 1 });
    });
  });

  describe('getClusters', () => {
    it('should execute GetAtlasConnectionQuery', async () => {
      queryBus.execute.mockResolvedValue({ clusters: [] });
      const result = await controller.getClusters(mockRequest(), 'conn-001');
      expect(queryBus.execute).toHaveBeenCalledWith(new GetAtlasConnectionQuery('conn-001', SEED_ORG_ID));
      expect(result).toEqual({ clusters: [] });
    });
  });

  describe('getClusterMetrics', () => {
    it('should parse metricNames and dates', async () => {
      queryBus.execute.mockResolvedValue({ series: [] });
      const dto = {
        metricNames: 'cpu,memory',
        from: '2026-01-01T00:00:00Z',
        to: '2026-01-02T00:00:00Z',
        granularity: '1h',
      };
      await controller.getClusterMetrics(mockRequest(), 'conn-001', 'cluster-0', dto);
      expect(queryBus.execute).toHaveBeenCalledWith(
        new GetClusterMetricsQuery(
          'conn-001', SEED_ORG_ID, 'cluster-0',
          ['cpu', 'memory'],
          new Date('2026-01-01T00:00:00Z'),
          new Date('2026-01-02T00:00:00Z'),
          '1h',
        ),
      );
    });

    it('should handle empty metricNames', async () => {
      queryBus.execute.mockResolvedValue({ series: [] });
      const dto = { metricNames: undefined, from: undefined, to: undefined };
      await controller.getClusterMetrics(mockRequest(), 'conn-001', 'cluster-0', dto);
      expect(queryBus.execute).toHaveBeenCalledWith(
        new GetClusterMetricsQuery('conn-001', SEED_ORG_ID, 'cluster-0', [], undefined, undefined, undefined),
      );
    });

    it('should handle defined metricNames as empty string', async () => {
      queryBus.execute.mockResolvedValue({ series: [] });
      const dto = { metricNames: '' };
      await controller.getClusterMetrics(mockRequest(), 'conn-001', 'cluster-0', dto);
      const call = queryBus.execute.mock.calls[0][0];
      expect(call.measurementNames).toEqual([]);
    });
  });

  describe('getSlowQueries', () => {
    it('should pass all dto fields', async () => {
      queryBus.execute.mockResolvedValue({ items: [], total: 0 });
      const dto = {
        from: '2026-01-01T00:00:00Z',
        to: '2026-01-02T00:00:00Z',
        threshold: 100,
        namespace: 'db.collection',
        page: 2,
        limit: 5,
      };
      await controller.getSlowQueries(mockRequest(), 'conn-001', 'cluster-0', dto);
      expect(queryBus.execute).toHaveBeenCalledWith(
        new GetSlowQueriesQuery(
          'conn-001', SEED_ORG_ID, 'cluster-0',
          new Date('2026-01-01T00:00:00Z'),
          new Date('2026-01-02T00:00:00Z'),
          100, 'db.collection', 2, 5,
        ),
      );
    });

    it('should handle undefined dates and optional fields', async () => {
      queryBus.execute.mockResolvedValue({ items: [], total: 0 });
      const dto = {};
      await controller.getSlowQueries(mockRequest(), 'conn-001', 'cluster-0', dto);
      expect(queryBus.execute).toHaveBeenCalledWith(
        new GetSlowQueriesQuery('conn-001', SEED_ORG_ID, 'cluster-0', undefined, undefined, undefined, undefined, undefined, undefined),
      );
    });
  });

  describe('getAlerts', () => {
    it('should pass status, page and limit', async () => {
      queryBus.execute.mockResolvedValue({ items: [], totalCount: 0 });
      const dto = { status: 'OPEN', page: 1, limit: 10 };
      await controller.getAlerts(mockRequest(), 'conn-001', dto);
      expect(queryBus.execute).toHaveBeenCalledWith(
        new GetAtlasAlertsQuery('conn-001', SEED_ORG_ID, 'OPEN', 1, 10),
      );
    });

    it('should handle undefined optional fields', async () => {
      queryBus.execute.mockResolvedValue({ items: [], totalCount: 0 });
      const dto = {};
      await controller.getAlerts(mockRequest(), 'conn-001', dto);
      expect(queryBus.execute).toHaveBeenCalledWith(
        new GetAtlasAlertsQuery('conn-001', SEED_ORG_ID, undefined, undefined, undefined),
      );
    });
  });

  describe('getSnapshots', () => {
    it('should pass connectionId, clusterName, page and limit', async () => {
      queryBus.execute.mockResolvedValue({ items: [], totalCount: 0 });
      const dto = { page: 2, limit: 5 };
      await controller.getSnapshots(mockRequest(), 'conn-001', 'cluster-0', dto);
      expect(queryBus.execute).toHaveBeenCalledWith(
        new GetBackupSnapshotsQuery('conn-001', 'cluster-0', SEED_ORG_ID, 2, 5),
      );
    });

    it('should handle undefined page and limit', async () => {
      queryBus.execute.mockResolvedValue({ items: [], totalCount: 0 });
      const dto = {};
      await controller.getSnapshots(mockRequest(), 'conn-001', 'cluster-0', dto);
      expect(queryBus.execute).toHaveBeenCalledWith(
        new GetBackupSnapshotsQuery('conn-001', 'cluster-0', SEED_ORG_ID, undefined, undefined),
      );
    });
  });

  describe('resolveOrganizationId', () => {
    it('should resolve org from req.user', async () => {
      queryBus.execute.mockResolvedValue({});
      await controller.getOverview(mockRequest());
      expect(queryBus.execute).toHaveBeenCalledWith(new GetOverviewStatsQuery(SEED_ORG_ID));
    });

    it('should resolve workspaceId from req.user', async () => {
      commandBus.execute.mockResolvedValue({});
      const dto = {
        name: 'test',
        publicKey: 'abc12345',
        privateKey: 'priv',
        groupId: 'a1b2c3d4e5f6a7b8c9d0e1f2',
      };
      await controller.registerConnection(mockRequest(), dto);
      expect(commandBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({ workspaceId: WS_ID }),
      );
    });

    it('should use empty string when no workspaceId on user', async () => {
      commandBus.execute.mockResolvedValue({});
      const req = { user: { organizationId: SEED_ORG_ID } };
      const dto = {
        name: 'test',
        publicKey: 'abc12345',
        privateKey: 'priv',
        groupId: 'a1b2c3d4e5f6a7b8c9d0e1f2',
      };
      await controller.registerConnection(req, dto);
      expect(commandBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({ workspaceId: '' }),
      );
    });
  });
});
