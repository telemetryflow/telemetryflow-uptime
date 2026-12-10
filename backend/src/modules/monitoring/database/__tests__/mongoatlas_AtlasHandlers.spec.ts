import { RegisterAtlasConnectionHandler } from '../db-mongodb-atlas/application/commands/register-atlas-connection.handler';
import { UpdateAtlasConnectionHandler } from '../db-mongodb-atlas/application/commands/update-atlas-connection.handler';
import { DeleteAtlasConnectionHandler } from '../db-mongodb-atlas/application/commands/delete-atlas-connection.handler';
import { SyncAtlasClustersHandler } from '../db-mongodb-atlas/application/commands/sync-atlas-clusters.handler';
import { TestAtlasConnectionHandler } from '../db-mongodb-atlas/application/commands/test-atlas-connection.handler';
import { ListAtlasConnectionsHandler } from '../db-mongodb-atlas/application/queries/list-atlas-connections.handler';
import { GetAtlasConnectionHandler } from '../db-mongodb-atlas/application/queries/get-atlas-connection.handler';
import { GetClusterMetricsHandler } from '../db-mongodb-atlas/application/queries/get-cluster-metrics.handler';
import { GetSlowQueriesHandler } from '../db-mongodb-atlas/application/queries/get-slow-queries.handler';
import { GetBackupSnapshotsHandler } from '../db-mongodb-atlas/application/queries/get-backup-snapshots.handler';
import { GetOverviewStatsHandler } from '../db-mongodb-atlas/application/queries/get-overview-stats.handler';
import { GetAtlasAlertsHandler } from '../db-mongodb-atlas/application/queries/get-atlas-alerts.handler';
import { RegisterAtlasConnectionCommand } from '../db-mongodb-atlas/application/commands/register-atlas-connection.command';
import { UpdateAtlasConnectionCommand } from '../db-mongodb-atlas/application/commands/update-atlas-connection.command';
import { DeleteAtlasConnectionCommand } from '../db-mongodb-atlas/application/commands/delete-atlas-connection.command';
import { SyncAtlasClustersCommand } from '../db-mongodb-atlas/application/commands/sync-atlas-clusters.command';
import { TestAtlasConnectionCommand } from '../db-mongodb-atlas/application/commands/test-atlas-connection.command';
import { ListAtlasConnectionsQuery } from '../db-mongodb-atlas/application/queries/list-atlas-connections.query';
import { GetAtlasConnectionQuery } from '../db-mongodb-atlas/application/queries/get-atlas-connection.query';
import { GetClusterMetricsQuery } from '../db-mongodb-atlas/application/queries/get-cluster-metrics.query';
import { GetSlowQueriesQuery } from '../db-mongodb-atlas/application/queries/get-slow-queries.query';
import { GetBackupSnapshotsQuery } from '../db-mongodb-atlas/application/queries/get-backup-snapshots.query';
import { GetOverviewStatsQuery } from '../db-mongodb-atlas/application/queries/get-overview-stats.query';
import { GetAtlasAlertsQuery } from '../db-mongodb-atlas/application/queries/get-atlas-alerts.query';

const ORG_ID = 'a0000000-0000-0000-0000-000000000001';
const WS_ID = 'w0000000-0000-0000-0000-000000000001';

const makeConnection = (overrides: Record<string, any> = {}) => ({
  id: 'conn-001',
  organizationId: ORG_ID,
  workspaceId: WS_ID,
  name: 'prod-atlas',
  publicKey: 'pub-key',
  encryptedPrivateKey: 'enc-priv-key',
  atlasGroupId: 'group-123',
  atlasOrgId: 'atlas-org-1',
  collectionInterval: 300,
  status: 'active',
  lastSyncAt: null,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
  ...overrides,
});

const makeCluster = (overrides: Record<string, any> = {}) => ({
  id: 'cluster-001',
  connectionId: 'conn-001',
  organizationId: ORG_ID,
  workspaceId: WS_ID,
  clusterName: 'cluster-0',
  clusterType: 'REPLICASET',
  providerName: 'AWS',
  regionName: 'us-east-1',
  mongodbVersion: '7.0.0',
  stateName: 'IDLE',
  diskSizeGb: 10,
  instanceSizeName: 'M10',
  connectionStringSrv: 'mongodb+srv://cluster-0.example.com',
  connectionStringStd: 'mongodb://cluster-0.example.com:27017',
  backupEnabled: true,
  pitEnabled: false,
  autoScalingCompute: {},
  autoScalingDisk: {},
  metadata: {},
  ...overrides,
});

function createConnectionRepo() {
  return {
    findById: jest.fn(),
    findByWorkspace: jest.fn(),
    findByOrgId: jest.fn(),
    findPaginated: jest.fn(),
    save: jest.fn(),
    update: jest.fn(),
    softDelete: jest.fn(),
  };
}

function createClusterRepo() {
  return {
    findByConnection: jest.fn(),
    save: jest.fn(),
    update: jest.fn(),
    softDelete: jest.fn(),
  };
}

function createEncryption() {
  return {
    encrypt: jest.fn().mockReturnValue('encrypted-value'),
    decrypt: jest.fn().mockReturnValue('decrypted-key'),
  };
}

function createEventBus() {
  return { publish: jest.fn() };
}

function createMetricsRepo() {
  return {
    queryMetrics: jest.fn(),
    selectTableForRange: jest.fn().mockReturnValue('db_mongodb_atlas_metrics'),
  };
}

function createQueriesRepo() {
  return {
    querySlowQueries: jest.fn(),
  };
}

function createScheduleRepo() {
  return {
    deactivateByConnection: jest.fn(),
  };
}

describe('RegisterAtlasConnectionHandler', () => {
  let handler: RegisterAtlasConnectionHandler;
  let connectionRepo: ReturnType<typeof createConnectionRepo>;
  let encryption: ReturnType<typeof createEncryption>;
  let eventBus: ReturnType<typeof createEventBus>;

  beforeEach(() => {
    connectionRepo = createConnectionRepo();
    encryption = createEncryption();
    eventBus = createEventBus();
    handler = new RegisterAtlasConnectionHandler(
      connectionRepo as any,
      encryption as any,
      eventBus as any,
    );
  });

  it('should register a new connection and publish event', async () => {
    const saved = makeConnection({ id: 'conn-new' });
    connectionRepo.findByWorkspace.mockResolvedValue([]);
    connectionRepo.save.mockResolvedValue(saved);

    const cmd = new RegisterAtlasConnectionCommand(
      ORG_ID, WS_ID, 'prod-atlas', 'pub-key', 'priv-key', 'group-123', 'atlas-org-1', 300,
    );

    const result = await handler.execute(cmd);

    expect(connectionRepo.findByWorkspace).toHaveBeenCalledWith(ORG_ID, WS_ID);
    expect(encryption.encrypt).toHaveBeenCalledWith('priv-key');
    expect(connectionRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: ORG_ID,
        workspaceId: WS_ID,
        name: 'prod-atlas',
        publicKey: 'pub-key',
        encryptedPrivateKey: 'encrypted-value',
        atlasGroupId: 'group-123',
        atlasOrgId: 'atlas-org-1',
        collectionInterval: 300,
        status: 'active',
      }),
    );
    expect(eventBus.publish).toHaveBeenCalledWith(
      expect.objectContaining({
        connectionId: 'conn-new',
        orgId: ORG_ID,
        name: 'prod-atlas',
        groupId: 'group-123',
      }),
    );
    expect(result).toEqual(saved);
  });

  it('should throw BadRequestException on duplicate name in workspace', async () => {
    const existing = makeConnection();
    connectionRepo.findByWorkspace.mockResolvedValue([existing]);

    const cmd = new RegisterAtlasConnectionCommand(
      ORG_ID, WS_ID, 'prod-atlas', 'pub', 'priv', 'g1',
    );

    await expect(handler.execute(cmd)).rejects.toThrow('already exists');
  });

  it('should use default collectionInterval of 300 when not provided', async () => {
    connectionRepo.findByWorkspace.mockResolvedValue([]);
    connectionRepo.save.mockResolvedValue(makeConnection());

    const cmd = new RegisterAtlasConnectionCommand(
      ORG_ID, WS_ID, 'conn', 'pub', 'priv', 'g1',
    );

    await handler.execute(cmd);

    expect(connectionRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({ collectionInterval: 300 }),
    );
  });
});

describe('UpdateAtlasConnectionHandler', () => {
  let handler: UpdateAtlasConnectionHandler;
  let connectionRepo: ReturnType<typeof createConnectionRepo>;
  let encryption: ReturnType<typeof createEncryption>;

  beforeEach(() => {
    connectionRepo = createConnectionRepo();
    encryption = createEncryption();
    handler = new UpdateAtlasConnectionHandler(
      connectionRepo as any,
      encryption as any,
    );
  });

  it('should update name and re-encrypt private key', async () => {
    const existing = makeConnection();
    connectionRepo.findById.mockResolvedValue(existing);
    connectionRepo.update.mockResolvedValue({ ...existing, name: 'renamed' });

    const cmd = new UpdateAtlasConnectionCommand(
      'conn-001', ORG_ID, 'renamed', 'new-pub', 'new-priv', 'g1', 600, 'active',
    );

    const result = await handler.execute(cmd);

    expect(connectionRepo.findById).toHaveBeenCalledWith('conn-001', ORG_ID);
    expect(encryption.encrypt).toHaveBeenCalledWith('new-priv');
    expect(connectionRepo.update).toHaveBeenCalledWith(
      'conn-001',
      ORG_ID,
      expect.objectContaining({
        name: 'renamed',
        publicKey: 'new-pub',
        collectionInterval: 600,
        encryptedPrivateKey: 'encrypted-value',
      }),
    );
    expect(result.name).toBe('renamed');
  });

  it('should throw NotFoundException when connection not found', async () => {
    connectionRepo.findById.mockResolvedValue(null);

    const cmd = new UpdateAtlasConnectionCommand('conn-999', ORG_ID, 'x');

    await expect(handler.execute(cmd)).rejects.toThrow('not found');
  });

  it('should not re-encrypt when private key not provided', async () => {
    connectionRepo.findById.mockResolvedValue(makeConnection());
    connectionRepo.update.mockResolvedValue(makeConnection());

    const cmd = new UpdateAtlasConnectionCommand('conn-001', ORG_ID, 'new-name');

    await handler.execute(cmd);

    expect(encryption.encrypt).not.toHaveBeenCalled();
    expect(connectionRepo.update).toHaveBeenCalledWith(
      'conn-001',
      ORG_ID,
      expect.not.objectContaining({ encryptedPrivateKey: expect.anything() }),
    );
  });

  it('should update only provided fields', async () => {
    connectionRepo.findById.mockResolvedValue(makeConnection());
    connectionRepo.update.mockResolvedValue(makeConnection());

    const cmd = new UpdateAtlasConnectionCommand(
      'conn-001', ORG_ID, undefined, undefined, undefined, undefined, undefined, 'inactive',
    );

    await handler.execute(cmd);

    expect(connectionRepo.update).toHaveBeenCalledWith(
      'conn-001',
      ORG_ID,
      { status: 'inactive' },
    );
  });
});

describe('DeleteAtlasConnectionHandler', () => {
  let handler: DeleteAtlasConnectionHandler;
  let connectionRepo: ReturnType<typeof createConnectionRepo>;
  let scheduleRepo: ReturnType<typeof createScheduleRepo>;

  beforeEach(() => {
    connectionRepo = createConnectionRepo();
    scheduleRepo = createScheduleRepo();
    handler = new DeleteAtlasConnectionHandler(
      connectionRepo as any,
      scheduleRepo as any,
    );
  });

  it('should soft-delete connection and deactivate schedules', async () => {
    connectionRepo.findById.mockResolvedValue(makeConnection());

    const cmd = new DeleteAtlasConnectionCommand('conn-001', ORG_ID);
    await handler.execute(cmd);

    expect(scheduleRepo.deactivateByConnection).toHaveBeenCalledWith('conn-001');
    expect(connectionRepo.softDelete).toHaveBeenCalledWith('conn-001', ORG_ID);
  });

  it('should throw NotFoundException when connection not found', async () => {
    connectionRepo.findById.mockResolvedValue(null);

    const cmd = new DeleteAtlasConnectionCommand('conn-999', ORG_ID);
    await expect(handler.execute(cmd)).rejects.toThrow('not found');
  });
});

describe('SyncAtlasClustersHandler', () => {
  let handler: SyncAtlasClustersHandler;
  let connectionRepo: ReturnType<typeof createConnectionRepo>;
  let clusterRepo: ReturnType<typeof createClusterRepo>;
  let encryption: ReturnType<typeof createEncryption>;

  let fetchSpy: jest.SpiedFunction<typeof global.fetch>;

  beforeEach(() => {
    connectionRepo = createConnectionRepo();
    clusterRepo = createClusterRepo();
    encryption = createEncryption();
    handler = new SyncAtlasClustersHandler(
      connectionRepo as any,
      clusterRepo as any,
      encryption as any,
    );
    fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ results: [], totalCount: 0 }),
    } as Response);
  });

  afterEach(() => {
    fetchSpy.mockRestore();
  });

  it('should throw NotFoundException when connection not found', async () => {
    connectionRepo.findById.mockResolvedValue(null);

    const cmd = new SyncAtlasClustersCommand('conn-999', ORG_ID);
    await expect(handler.execute(cmd)).rejects.toThrow('not found');
  });

  it('should throw error when Atlas API returns non-OK status', async () => {
    connectionRepo.findById.mockResolvedValue(makeConnection());
    fetchSpy.mockResolvedValue({
      ok: false,
      status: 401,
      text: async () => 'Unauthorized',
    } as Response);

    const cmd = new SyncAtlasClustersCommand('conn-001', ORG_ID);
    await expect(handler.execute(cmd)).rejects.toThrow('Atlas API returned 401');
  });

  it('should add new clusters when remote has new entries', async () => {
    connectionRepo.findById.mockResolvedValue(makeConnection());
    clusterRepo.findByConnection.mockResolvedValue([]);
    clusterRepo.save.mockResolvedValue({ id: 'new-cluster' });
    connectionRepo.update.mockResolvedValue(makeConnection());

    fetchSpy.mockResolvedValue({
      ok: true,
      json: async () => ({
        results: [{
          name: 'new-cluster',
          clusterType: 'REPLICASET',
          providerSettings: { providerName: 'AWS', regionName: 'eu-west-1', instanceSizeName: 'M30' },
          mongoDBVersion: '7.0',
          stateName: 'IDLE',
          diskSizeGB: 20,
          connectionStrings: { standardSrv: 'mongodb+srv://new.example.com' },
        }],
        totalCount: 1,
      }),
    } as Response);

    const cmd = new SyncAtlasClustersCommand('conn-001', ORG_ID);
    const result = await handler.execute(cmd);

    expect(result.added).toBe(1);
    expect(result.updated).toBe(0);
    expect(result.removed).toBe(0);
    expect(result.totalClusters).toBe(1);
    expect(clusterRepo.save).toHaveBeenCalled();
    expect(connectionRepo.update).toHaveBeenCalledWith('conn-001', ORG_ID, expect.objectContaining({ lastSyncAt: expect.any(Date) }));
  });

  it('should update existing clusters and remove stale ones', async () => {
    const conn = makeConnection();
    connectionRepo.findById.mockResolvedValue(conn);

    const existingCluster = makeCluster({ clusterName: 'old-cluster' });
    clusterRepo.findByConnection.mockResolvedValue([existingCluster]);
    clusterRepo.update.mockResolvedValue(existingCluster);
    clusterRepo.softDelete.mockResolvedValue(undefined);
    connectionRepo.update.mockResolvedValue(conn);

    fetchSpy.mockResolvedValue({
      ok: true,
      json: async () => ({
        results: [{
          name: 'old-cluster',
          clusterType: 'SHARDED',
          providerSettings: { providerName: 'GCP' },
          mongoDBVersion: '6.0',
          stateName: 'UPDATING',
        }],
        totalCount: 1,
      }),
    } as Response);

    const cmd = new SyncAtlasClustersCommand('conn-001', ORG_ID);
    const result = await handler.execute(cmd);

    expect(result.updated).toBe(1);
    expect(result.removed).toBe(0);
    expect(clusterRepo.update).toHaveBeenCalled();
  });

  it('should remove clusters that no longer exist remotely', async () => {
    const conn = makeConnection();
    connectionRepo.findById.mockResolvedValue(conn);

    const staleCluster = makeCluster({ id: 'stale-001', clusterName: 'gone' });
    clusterRepo.findByConnection.mockResolvedValue([staleCluster]);
    clusterRepo.softDelete.mockResolvedValue(undefined);
    connectionRepo.update.mockResolvedValue(conn);

    fetchSpy.mockResolvedValue({
      ok: true,
      json: async () => ({ results: [], totalCount: 0 }),
    } as Response);

    const cmd = new SyncAtlasClustersCommand('conn-001', ORG_ID);
    const result = await handler.execute(cmd);

    expect(result.removed).toBe(1);
    expect(clusterRepo.softDelete).toHaveBeenCalledWith('stale-001');
  });

  it('should handle empty results from API', async () => {
    connectionRepo.findById.mockResolvedValue(makeConnection());
    clusterRepo.findByConnection.mockResolvedValue([]);
    connectionRepo.update.mockResolvedValue(makeConnection());

    fetchSpy.mockResolvedValue({
      ok: true,
      json: async () => ({}),
    } as Response);

    const cmd = new SyncAtlasClustersCommand('conn-001', ORG_ID);
    const result = await handler.execute(cmd);

    expect(result.totalClusters).toBe(0);
    expect(result.clusters).toEqual([]);
  });
});

describe('TestAtlasConnectionHandler', () => {
  let handler: TestAtlasConnectionHandler;
  let connectionRepo: ReturnType<typeof createConnectionRepo>;
  let encryption: ReturnType<typeof createEncryption>;
  let fetchSpy: jest.SpiedFunction<typeof global.fetch>;

  beforeEach(() => {
    connectionRepo = createConnectionRepo();
    encryption = createEncryption();
    handler = new TestAtlasConnectionHandler(
      connectionRepo as any,
      encryption as any,
    );
  });

  afterEach(() => {
    if (fetchSpy) fetchSpy.mockRestore();
  });

  it('should throw NotFoundException when connection not found', async () => {
    connectionRepo.findById.mockResolvedValue(null);

    const cmd = new TestAtlasConnectionCommand('conn-999', ORG_ID);
    await expect(handler.execute(cmd)).rejects.toThrow('not found');
  });

  it('should return success result on valid API response', async () => {
    connectionRepo.findById.mockResolvedValue(makeConnection());
    fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ results: [{ name: 'c1' }, { name: 'c2' }], totalCount: 2 }),
    } as Response);

    const cmd = new TestAtlasConnectionCommand('conn-001', ORG_ID);
    const result = await handler.execute(cmd);

    expect(result.success).toBe(true);
    expect(result.clusterCount).toBe(2);
    expect(result.groupId).toBe('group-123');
    expect(result.responseTimeMs).toBeGreaterThanOrEqual(0);
  });

  it('should return failure result on non-OK API response', async () => {
    connectionRepo.findById.mockResolvedValue(makeConnection());
    fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: false,
      status: 403,
      text: async () => 'Forbidden',
    } as Response);

    const cmd = new TestAtlasConnectionCommand('conn-001', ORG_ID);
    const result = await handler.execute(cmd);

    expect(result.success).toBe(false);
    expect(result.error).toBe('Forbidden');
  });

  it('should return failure result on fetch error', async () => {
    connectionRepo.findById.mockResolvedValue(makeConnection());
    fetchSpy = jest.spyOn(global, 'fetch').mockRejectedValue(new Error('Network error'));

    const cmd = new TestAtlasConnectionCommand('conn-001', ORG_ID);
    const result = await handler.execute(cmd);

    expect(result.success).toBe(false);
    expect(result.error).toBe('Network error');
  });
});

describe('ListAtlasConnectionsHandler', () => {
  let handler: ListAtlasConnectionsHandler;
  let connectionRepo: ReturnType<typeof createConnectionRepo>;

  beforeEach(() => {
    connectionRepo = createConnectionRepo();
    handler = new ListAtlasConnectionsHandler(connectionRepo as any);
  });

  it('should return paginated connections with defaults', async () => {
    const items = [makeConnection(), makeConnection({ id: 'conn-002' })];
    connectionRepo.findPaginated.mockResolvedValue({ items, total: 2 });

    const query = new ListAtlasConnectionsQuery(ORG_ID);
    const result = await handler.execute(query);

    expect(connectionRepo.findPaginated).toHaveBeenCalledWith(ORG_ID, 1, 20);
    expect(result).toEqual({ items, total: 2, page: 1, limit: 20 });
  });

  it('should use provided page and limit', async () => {
    connectionRepo.findPaginated.mockResolvedValue({ items: [], total: 0 });

    const query = new ListAtlasConnectionsQuery(ORG_ID, 3, 5);
    const result = await handler.execute(query);

    expect(connectionRepo.findPaginated).toHaveBeenCalledWith(ORG_ID, 3, 5);
    expect(result.page).toBe(3);
    expect(result.limit).toBe(5);
  });
});

describe('GetAtlasConnectionHandler', () => {
  let handler: GetAtlasConnectionHandler;
  let connectionRepo: ReturnType<typeof createConnectionRepo>;
  let clusterRepo: ReturnType<typeof createClusterRepo>;

  beforeEach(() => {
    connectionRepo = createConnectionRepo();
    clusterRepo = createClusterRepo();
    handler = new GetAtlasConnectionHandler(
      connectionRepo as any,
      clusterRepo as any,
    );
  });

  it('should return connection with clusters', async () => {
    const conn = makeConnection();
    const clusters = [makeCluster()];
    connectionRepo.findById.mockResolvedValue(conn);
    clusterRepo.findByConnection.mockResolvedValue(clusters);

    const query = new GetAtlasConnectionQuery('conn-001', ORG_ID);
    const result = await handler.execute(query);

    expect(result.id).toBe('conn-001');
    expect(result.name).toBe('prod-atlas');
    expect(result.clusters).toHaveLength(1);
    expect(result.clusters[0]).toEqual(
      expect.objectContaining({
        id: 'cluster-001',
        clusterName: 'cluster-0',
        clusterType: 'REPLICASET',
        providerName: 'AWS',
      }),
    );
  });

  it('should throw NotFoundException when connection not found', async () => {
    connectionRepo.findById.mockResolvedValue(null);

    const query = new GetAtlasConnectionQuery('conn-999', ORG_ID);
    await expect(handler.execute(query)).rejects.toThrow('not found');
  });
});

describe('GetClusterMetricsHandler', () => {
  let handler: GetClusterMetricsHandler;
  let metricsRepo: ReturnType<typeof createMetricsRepo>;

  beforeEach(() => {
    metricsRepo = createMetricsRepo();
    handler = new GetClusterMetricsHandler(metricsRepo as any);
  });

  it('should query metrics with default 6h range', async () => {
    metricsRepo.queryMetrics.mockResolvedValue([]);

    const query = new GetClusterMetricsQuery('conn-001', ORG_ID, 'cluster-0', ['cpu']);
    const result = await handler.execute(query);

    expect(result.connectionId).toBe('conn-001');
    expect(result.clusterName).toBe('cluster-0');
    expect(result.table).toBe('db_mongodb_atlas_metrics');
    expect(metricsRepo.queryMetrics).toHaveBeenCalledWith(
      expect.objectContaining({ connectionId: 'conn-001', organizationId: ORG_ID }),
    );
  });

  it('should use explicit granularity raw', async () => {
    metricsRepo.queryMetrics.mockResolvedValue([]);

    const query = new GetClusterMetricsQuery('conn-001', ORG_ID, undefined, [], undefined, undefined, 'raw');
    await handler.execute(query);

    expect(metricsRepo.queryMetrics).toHaveBeenCalledWith(
      expect.objectContaining({ table: 'db_mongodb_atlas_metrics' }),
    );
  });

  it('should use explicit granularity 1m', async () => {
    metricsRepo.queryMetrics.mockResolvedValue([]);

    const query = new GetClusterMetricsQuery('conn-001', ORG_ID, undefined, [], undefined, undefined, '1m');
    await handler.execute(query);

    expect(metricsRepo.queryMetrics).toHaveBeenCalledWith(
      expect.objectContaining({ table: 'db_mongodb_atlas_metrics_1m' }),
    );
  });

  it('should use explicit granularity 1h', async () => {
    metricsRepo.queryMetrics.mockResolvedValue([]);

    const query = new GetClusterMetricsQuery('conn-001', ORG_ID, undefined, [], undefined, undefined, '1h');
    await handler.execute(query);

    expect(metricsRepo.queryMetrics).toHaveBeenCalledWith(
      expect.objectContaining({ table: 'db_mongodb_atlas_metrics_1h' }),
    );
  });

  it('should use explicit granularity 1d', async () => {
    metricsRepo.queryMetrics.mockResolvedValue([]);

    const query = new GetClusterMetricsQuery('conn-001', ORG_ID, undefined, [], undefined, undefined, '1d');
    await handler.execute(query);

    expect(metricsRepo.queryMetrics).toHaveBeenCalledWith(
      expect.objectContaining({ table: 'db_mongodb_atlas_metrics_1d' }),
    );
  });

  it('should fall back to selectTableForRange for unknown granularity', async () => {
    metricsRepo.queryMetrics.mockResolvedValue([]);

    const query = new GetClusterMetricsQuery('conn-001', ORG_ID, undefined, [], undefined, undefined, 'unknown');
    await handler.execute(query);

    expect(metricsRepo.selectTableForRange).toHaveBeenCalled();
  });
});

describe('GetSlowQueriesHandler', () => {
  let handler: GetSlowQueriesHandler;
  let queriesRepo: ReturnType<typeof createQueriesRepo>;

  beforeEach(() => {
    queriesRepo = createQueriesRepo();
    handler = new GetSlowQueriesHandler(queriesRepo as any);
  });

  it('should return slow queries with default range and pagination', async () => {
    const items = [{ id: 'q1' }];
    queriesRepo.querySlowQueries.mockResolvedValue({ items, total: 1 });

    const query = new GetSlowQueriesQuery('conn-001', ORG_ID);
    const result = await handler.execute(query);

    expect(result.connectionId).toBe('conn-001');
    expect(result.items).toEqual(items);
    expect(result.page).toBe(1);
    expect(result.limit).toBe(20);
    expect(queriesRepo.querySlowQueries).toHaveBeenCalledWith(
      expect.objectContaining({ connectionId: 'conn-001', organizationId: ORG_ID }),
    );
  });

  it('should pass threshold and namespace to repo', async () => {
    queriesRepo.querySlowQueries.mockResolvedValue({ items: [], total: 0 });

    const query = new GetSlowQueriesQuery('conn-001', ORG_ID, 'cluster-0', undefined, undefined, 100, 'db.collection', 2, 5);
    await handler.execute(query);

    expect(queriesRepo.querySlowQueries).toHaveBeenCalledWith(
      expect.objectContaining({ threshold: 100, namespace: 'db.collection', page: 2, limit: 5 }),
    );
  });
});

describe('GetBackupSnapshotsHandler', () => {
  let handler: GetBackupSnapshotsHandler;
  let connectionRepo: ReturnType<typeof createConnectionRepo>;
  let encryption: ReturnType<typeof createEncryption>;
  let fetchSpy: jest.SpiedFunction<typeof global.fetch>;

  beforeEach(() => {
    connectionRepo = createConnectionRepo();
    encryption = createEncryption();
    handler = new GetBackupSnapshotsHandler(
      connectionRepo as any,
      encryption as any,
    );
  });

  afterEach(() => {
    if (fetchSpy) fetchSpy.mockRestore();
  });

  it('should throw NotFoundException when connection not found', async () => {
    connectionRepo.findById.mockResolvedValue(null);

    const query = new GetBackupSnapshotsQuery('conn-999', 'cluster-0', ORG_ID);
    await expect(handler.execute(query)).rejects.toThrow('not found');
  });

  it('should return snapshots on successful API response', async () => {
    connectionRepo.findById.mockResolvedValue(makeConnection());
    fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        results: [{
          id: 'snap-001',
          snapshotType: 'onDemand',
          status: 'completed',
          createdAt: '2026-01-01',
          expiresAt: '2026-01-08',
          mongoDBVersion: '7.0',
          snapshotSizeBytes: 1024,
          clusterName: 'cluster-0',
        }],
        totalCount: 1,
      }),
    } as Response);

    const query = new GetBackupSnapshotsQuery('conn-001', 'cluster-0', ORG_ID);
    const result = await handler.execute(query);

    expect(result.items).toHaveLength(1);
    expect(result.items[0].id).toBe('snap-001');
    expect(result.totalCount).toBe(1);
  });

  it('should return empty items on non-OK API response', async () => {
    connectionRepo.findById.mockResolvedValue(makeConnection());
    fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: false,
      status: 500,
      text: async () => 'Server Error',
    } as Response);

    const query = new GetBackupSnapshotsQuery('conn-001', 'cluster-0', ORG_ID);
    const result = await handler.execute(query);

    expect(result.items).toEqual([]);
    expect(result.totalCount).toBe(0);
  });

  it('should return empty items on fetch error', async () => {
    connectionRepo.findById.mockResolvedValue(makeConnection());
    fetchSpy = jest.spyOn(global, 'fetch').mockRejectedValue(new Error('timeout'));

    const query = new GetBackupSnapshotsQuery('conn-001', 'cluster-0', ORG_ID);
    const result = await handler.execute(query);

    expect(result.items).toEqual([]);
    expect(result.totalCount).toBe(0);
  });
});

describe('GetOverviewStatsHandler', () => {
  let handler: GetOverviewStatsHandler;
  let connectionRepo: ReturnType<typeof createConnectionRepo>;
  let clusterRepo: ReturnType<typeof createClusterRepo>;

  beforeEach(() => {
    connectionRepo = createConnectionRepo();
    clusterRepo = createClusterRepo();
    handler = new GetOverviewStatsHandler(
      connectionRepo as any,
      clusterRepo as any,
    );
  });

  it('should return correct overview stats', async () => {
    const connections = [
      makeConnection({ id: 'c1', status: 'active' }),
      makeConnection({ id: 'c2', status: 'inactive' }),
    ];
    connectionRepo.findByOrgId.mockResolvedValue({ items: connections });
    clusterRepo.findByConnection.mockResolvedValue([makeCluster()]);

    const query = new GetOverviewStatsQuery(ORG_ID);
    const result = await handler.execute(query);

    expect(result.totalConnections).toBe(2);
    expect(result.activeConnections).toBe(1);
    expect(result.inactiveConnections).toBe(1);
    expect(result.totalClusters).toBe(2);
    expect(result.connections).toHaveLength(2);
  });

  it('should handle empty org', async () => {
    connectionRepo.findByOrgId.mockResolvedValue({ items: [] });

    const query = new GetOverviewStatsQuery(ORG_ID);
    const result = await handler.execute(query);

    expect(result.totalConnections).toBe(0);
    expect(result.activeConnections).toBe(0);
    expect(result.inactiveConnections).toBe(0);
    expect(result.totalClusters).toBe(0);
  });
});

describe('GetAtlasAlertsHandler', () => {
  let handler: GetAtlasAlertsHandler;
  let connectionRepo: ReturnType<typeof createConnectionRepo>;
  let encryption: ReturnType<typeof createEncryption>;
  let fetchSpy: jest.SpiedFunction<typeof global.fetch>;

  beforeEach(() => {
    connectionRepo = createConnectionRepo();
    encryption = createEncryption();
    handler = new GetAtlasAlertsHandler(
      connectionRepo as any,
      encryption as any,
    );
  });

  afterEach(() => {
    if (fetchSpy) fetchSpy.mockRestore();
  });

  it('should throw NotFoundException when connection not found', async () => {
    connectionRepo.findById.mockResolvedValue(null);

    const query = new GetAtlasAlertsQuery('conn-999', ORG_ID);
    await expect(handler.execute(query)).rejects.toThrow('not found');
  });

  it('should return alerts on successful API response', async () => {
    connectionRepo.findById.mockResolvedValue(makeConnection());
    fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        results: [{
          id: 'alert-001',
          eventTypeName: 'OUTSIDE_METRIC_THRESHOLD',
          status: 'OPEN',
          severity: 'WARNING',
          message: 'CPU high',
          created: '2026-01-01',
          updated: '2026-01-01',
          metricName: 'CPU_USAGE',
          metricThreshold: { threshold: 80 },
          currentValue: { number: 95 },
        }],
        totalCount: 1,
      }),
    } as Response);

    const query = new GetAtlasAlertsQuery('conn-001', ORG_ID);
    const result = await handler.execute(query);

    expect(result.items).toHaveLength(1);
    expect(result.items[0].metricThreshold).toBe(80);
    expect(result.items[0].currentValue).toBe(95);
    expect(result.totalCount).toBe(1);
  });

  it('should filter by status when provided', async () => {
    connectionRepo.findById.mockResolvedValue(makeConnection());
    fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ results: [], totalCount: 0 }),
    } as Response);

    const query = new GetAtlasAlertsQuery('conn-001', ORG_ID, 'OPEN');
    await handler.execute(query);

    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringContaining('status=OPEN'),
      expect.anything(),
    );
  });

  it('should return empty items on API error', async () => {
    connectionRepo.findById.mockResolvedValue(makeConnection());
    fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: false,
      status: 500,
      text: async () => 'Error',
    } as Response);

    const query = new GetAtlasAlertsQuery('conn-001', ORG_ID);
    const result = await handler.execute(query);

    expect(result.items).toEqual([]);
    expect(result.totalCount).toBe(0);
  });

  it('should return empty items on fetch exception', async () => {
    connectionRepo.findById.mockResolvedValue(makeConnection());
    fetchSpy = jest.spyOn(global, 'fetch').mockRejectedValue(new Error('fail'));

    const query = new GetAtlasAlertsQuery('conn-001', ORG_ID);
    const result = await handler.execute(query);

    expect(result.items).toEqual([]);
    expect(result.totalCount).toBe(0);
  });
});
