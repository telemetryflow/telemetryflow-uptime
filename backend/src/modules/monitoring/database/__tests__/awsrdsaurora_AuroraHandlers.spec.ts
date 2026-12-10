import { ConflictException, NotFoundException } from '@nestjs/common';
import { GetAuroraClusterHandler } from '../db-aws-rds-aurora/application/handlers/get-aurora-cluster.handler';
import { RegisterAuroraClusterHandler } from '../db-aws-rds-aurora/application/handlers/register-aurora-cluster.handler';
import { ListAuroraClustersHandler } from '../db-aws-rds-aurora/application/handlers/list-aurora-clusters.handler';
import { GetTopSQLHandler } from '../db-aws-rds-aurora/application/handlers/get-top-sql.handler';
import { GetWaitEventsHandler } from '../db-aws-rds-aurora/application/handlers/get-wait-events.handler';
import { DeregisterAuroraClusterHandler } from '../db-aws-rds-aurora/application/handlers/deregister-aurora-cluster.handler';
import { GetAcuCapacityHandler } from '../db-aws-rds-aurora/application/handlers/get-acu-capacity.handler';
import { GetAuroraEventsHandler } from '../db-aws-rds-aurora/application/handlers/get-aurora-events.handler';
import { GetAuroraFeaturesHandler } from '../db-aws-rds-aurora/application/handlers/get-aurora-features.handler';
import { GetAuroraMetricsHandler } from '../db-aws-rds-aurora/application/handlers/get-aurora-metrics.handler';
import { GetClusterTopologyHandler } from '../db-aws-rds-aurora/application/handlers/get-cluster-topology.handler';
import { GetGlobalDatabaseStatusHandler } from '../db-aws-rds-aurora/application/handlers/get-global-database-status.handler';
import { GetInstanceMetricsHandler } from '../db-aws-rds-aurora/application/handlers/get-instance-metrics.handler';
import { IngestAuroraMetricsHandler } from '../db-aws-rds-aurora/application/handlers/ingest-aurora-metrics.handler';
import { IngestPerformanceInsightsHandler } from '../db-aws-rds-aurora/application/handlers/ingest-performance-insights.handler';
import { RecordFailoverEventHandler } from '../db-aws-rds-aurora/application/handlers/record-failover-event.handler';
import { RecordScalingEventHandler } from '../db-aws-rds-aurora/application/handlers/record-scaling-event.handler';
import { SyncAuroraTopologyHandler } from '../db-aws-rds-aurora/application/handlers/sync-aurora-topology.handler';
import { UpdateAuroraClusterHandler } from '../db-aws-rds-aurora/application/handlers/update-aurora-cluster.handler';
import { GetAuroraClusterQuery } from '../db-aws-rds-aurora/application/queries/get-aurora-cluster.query';
import { RegisterAuroraClusterCommand } from '../db-aws-rds-aurora/application/commands/register-aurora-cluster.command';
import { ListAuroraClustersQuery } from '../db-aws-rds-aurora/application/queries/list-aurora-clusters.query';
import { GetTopSQLQuery } from '../db-aws-rds-aurora/application/queries/get-top-sql.query';
import { GetWaitEventsQuery } from '../db-aws-rds-aurora/application/queries/get-wait-events.query';
import { DeregisterAuroraClusterCommand } from '../db-aws-rds-aurora/application/commands/deregister-aurora-cluster.command';
import { UpdateAuroraClusterCommand } from '../db-aws-rds-aurora/application/commands/update-aurora-cluster.command';
import { IngestAuroraMetricsCommand } from '../db-aws-rds-aurora/application/commands/ingest-aurora-metrics.command';
import { IngestPerformanceInsightsCommand } from '../db-aws-rds-aurora/application/commands/ingest-performance-insights.command';
import { RecordFailoverEventCommand } from '../db-aws-rds-aurora/application/commands/record-failover-event.command';
import { RecordScalingEventCommand } from '../db-aws-rds-aurora/application/commands/record-scaling-event.command';
import { SyncAuroraTopologyCommand } from '../db-aws-rds-aurora/application/commands/sync-aurora-topology.command';
import { GetAcuCapacityQuery } from '../db-aws-rds-aurora/application/queries/get-acu-capacity.query';
import { GetAuroraEventsQuery } from '../db-aws-rds-aurora/application/queries/get-aurora-events.query';
import { GetAuroraFeaturesQuery } from '../db-aws-rds-aurora/application/queries/get-aurora-features.query';
import { GetAuroraMetricsQuery } from '../db-aws-rds-aurora/application/queries/get-aurora-metrics.query';
import { GetClusterTopologyQuery } from '../db-aws-rds-aurora/application/queries/get-cluster-topology.query';
import { GetGlobalDatabaseStatusQuery } from '../db-aws-rds-aurora/application/queries/get-global-database-status.query';
import { GetInstanceMetricsQuery } from '../db-aws-rds-aurora/application/queries/get-instance-metrics.query';

const SEED_ORG_ID = 'a0000000-0000-0000-0000-000000000001';

const mockCluster = (overrides: Record<string, any> = {}) => ({
  id: 'cluster-001',
  clusterIdentifier: 'aurora-cluster-1',
  clusterArn: 'arn:aws:rds:*:us-east-1:cluster:aurora-cluster-1',
  dbConnectionId: '',
  engineType: 'aurora-mysql',
  engineVersion: '8.0.mysql_aurora.3.02.0',
  clusterStatus: 'available',
  writerInstanceId: 'writer-1',
  readerInstanceIds: ['reader-1', 'reader-2'],
  clusterEndpoint: 'cluster-1.cluster-xyz.us-east-1.rds.amazonaws.com',
  readerEndpoint: 'cluster-1.cluster-ro-xyz.us-east-1.rds.amazonaws.com',
  customEndpoints: [],
  availabilityZones: ['us-east-1a', 'us-east-1b'],
  isServerlessV2: false,
  minAcu: null,
  maxAcu: null,
  isGlobalDatabase: false,
  globalClusterArn: null,
  backtrackWindow: 0,
  parallelQueryEnabled: false,
  deletionProtection: false,
  lastTopologySyncAt: null,
  organizationId: SEED_ORG_ID,
  createdAt: new Date('2026-01-01'),
  updatedAt: new Date('2026-01-02'),
  ...overrides,
});

const mockInstance = (overrides: Record<string, any> = {}) => ({
  id: 'inst-001',
  instanceIdentifier: 'aurora-instance-1',
  instanceClass: 'db.r6g.large',
  role: 'writer',
  availabilityZone: 'us-east-1a',
  status: 'available',
  isServerlessV2: false,
  currentAcu: null,
  promotionTier: 1,
  engineVersion: '8.0.mysql_aurora.3.02.0',
  clusterTopologyId: 'cluster-001',
  organizationId: SEED_ORG_ID,
  instanceArn: 'arn:aws:rds:us-east-1::db:aurora-instance-1',
  lastStatusSyncAt: null,
  ...overrides,
});

describe('Aurora Handlers', () => {
  describe('GetAuroraClusterHandler', () => {
    let handler: GetAuroraClusterHandler;
    let clusterRepo: any;
    let instanceRepo: any;

    beforeEach(() => {
      clusterRepo = { findById: jest.fn() };
      instanceRepo = { findByClusterTopologyId: jest.fn() };
      handler = new GetAuroraClusterHandler(clusterRepo, instanceRepo);
    });

    it('should return cluster with instances when found', async () => {
      const cluster = mockCluster();
      const instances = [mockInstance(), mockInstance({ id: 'inst-002', role: 'reader' })];
      clusterRepo.findById.mockResolvedValue(cluster);
      instanceRepo.findByClusterTopologyId.mockResolvedValue(instances);

      const result = await handler.execute(  new GetAuroraClusterQuery(SEED_ORG_ID, 'cluster-001'));

      expect(result).not.toBeNull();
      expect(result!.id).toBe('cluster-001');
      expect(result!.clusterIdentifier).toBe('aurora-cluster-1');
      expect(result!.instances).toHaveLength(2);
      expect(result!.instances[0].id).toBe('inst-001');
      expect(result!.instances[1].role).toBe('reader');
    });

    it('should return null when cluster not found', async () => {
      clusterRepo.findById.mockResolvedValue(null);
      const result = await handler.execute(  new GetAuroraClusterQuery(SEED_ORG_ID, 'nonexistent'));
      expect(result).toBeNull();
    });

    it('should return null when organizationId does not match', async () => {
      clusterRepo.findById.mockResolvedValue(mockCluster({ organizationId: 'org-other' }));
      const result = await handler.execute(  new GetAuroraClusterQuery(SEED_ORG_ID, 'cluster-001'));
      expect(result).toBeNull();
    });

    it('should return cluster with empty instances array', async () => {
      clusterRepo.findById.mockResolvedValue(mockCluster());
      instanceRepo.findByClusterTopologyId.mockResolvedValue([]);
      const result = await handler.execute(  new GetAuroraClusterQuery(SEED_ORG_ID, 'cluster-001'));
      expect(result!.instances).toEqual([]);
    });

    it('should map all cluster fields correctly', async () => {
      clusterRepo.findById.mockResolvedValue(mockCluster());
      instanceRepo.findByClusterTopologyId.mockResolvedValue([]);
      const result = await handler.execute(  new GetAuroraClusterQuery(SEED_ORG_ID, 'cluster-001'));
      expect(result).toHaveProperty('id');
      expect(result).toHaveProperty('clusterIdentifier');
      expect(result).toHaveProperty('clusterArn');
      expect(result).toHaveProperty('dbConnectionId');
      expect(result).toHaveProperty('engineType');
      expect(result).toHaveProperty('engineVersion');
      expect(result).toHaveProperty('clusterStatus');
      expect(result).toHaveProperty('writerInstanceId');
      expect(result).toHaveProperty('readerInstanceIds');
      expect(result).toHaveProperty('clusterEndpoint');
      expect(result).toHaveProperty('readerEndpoint');
      expect(result).toHaveProperty('customEndpoints');
      expect(result).toHaveProperty('availabilityZones');
      expect(result).toHaveProperty('isServerlessV2');
      expect(result).toHaveProperty('minAcu');
      expect(result).toHaveProperty('maxAcu');
      expect(result).toHaveProperty('isGlobalDatabase');
      expect(result).toHaveProperty('globalClusterArn');
      expect(result).toHaveProperty('backtrackWindow');
      expect(result).toHaveProperty('parallelQueryEnabled');
      expect(result).toHaveProperty('deletionProtection');
      expect(result).toHaveProperty('lastTopologySyncAt');
      expect(result).toHaveProperty('organizationId');
      expect(result).toHaveProperty('createdAt');
      expect(result).toHaveProperty('updatedAt');
    });

    it('should map all instance fields correctly', async () => {
      clusterRepo.findById.mockResolvedValue(mockCluster());
      instanceRepo.findByClusterTopologyId.mockResolvedValue([mockInstance()]);
      const result = await handler.execute(  new GetAuroraClusterQuery(SEED_ORG_ID, 'cluster-001'));
      const inst = result!.instances[0];
      expect(inst).toHaveProperty('id');
      expect(inst).toHaveProperty('instanceIdentifier');
      expect(inst).toHaveProperty('instanceClass');
      expect(inst).toHaveProperty('role');
      expect(inst).toHaveProperty('availabilityZone');
      expect(inst).toHaveProperty('status');
      expect(inst).toHaveProperty('isServerlessV2');
      expect(inst).toHaveProperty('currentAcu');
      expect(inst).toHaveProperty('promotionTier');
      expect(inst).toHaveProperty('engineVersion');
      expect(inst).toHaveProperty('autoMinorVersionUpgrade');
      expect(inst).toHaveProperty('lastStatusSyncAt');
    });
  });

  describe('RegisterAuroraClusterHandler', () => {
    let handler: RegisterAuroraClusterHandler;
    let clusterRepo: any;

    beforeEach(() => {
      clusterRepo = {
        findByOrgAndIdentifier: jest.fn(),
        save: jest.fn(),
      };
      handler = new RegisterAuroraClusterHandler(clusterRepo);
    });

    it('should register a new cluster', async () => {
      clusterRepo.findByOrgAndIdentifier.mockResolvedValue(null);
      clusterRepo.save.mockResolvedValue({ id: 'cluster-new' });

      const result = await handler.execute(
        new RegisterAuroraClusterCommand(
          SEED_ORG_ID, 'new-cluster', 'aurora-mysql', '8.0', 'us-east-1',
          'cred-ref', 60, true, false, undefined, undefined, false, 'ws-001',
        ),
      );

      expect(result).toEqual({ id: 'cluster-new' });
      expect(clusterRepo.save).toHaveBeenCalledTimes(1);
    });

    it('should throw ConflictException when cluster already exists', async () => {
      clusterRepo.findByOrgAndIdentifier.mockResolvedValue(mockCluster());

      await expect(
        handler.execute(
          new RegisterAuroraClusterCommand(
            SEED_ORG_ID, 'aurora-cluster-1', 'aurora-mysql',
          ),
        ),
      ).rejects.toThrow(ConflictException);
    });

    it('should generate correct ARN with region', async () => {
      clusterRepo.findByOrgAndIdentifier.mockResolvedValue(null);
      clusterRepo.save.mockImplementation((e: any) => ({ id: 'cluster-new', ...e }));

      await handler.execute(
        new RegisterAuroraClusterCommand(
          SEED_ORG_ID, 'my-cluster', 'aurora-mysql', undefined, 'eu-west-1',
        ),
      );

      const savedEntity = clusterRepo.save.mock.calls[0][0];
      expect(savedEntity.clusterArn).toBe('arn:aws:rds:*:eu-west-1:cluster:my-cluster');
    });

    it('should use default region us-east-1 when not provided', async () => {
      clusterRepo.findByOrgAndIdentifier.mockResolvedValue(null);
      clusterRepo.save.mockImplementation((e: any) => ({ id: 'cluster-new', ...e }));

      await handler.execute(
        new RegisterAuroraClusterCommand(SEED_ORG_ID, 'my-cluster', 'aurora-mysql'),
      );

      const savedEntity = clusterRepo.save.mock.calls[0][0];
      expect(savedEntity.clusterArn).toContain('us-east-1');
    });

    it('should set serverlessV2 defaults', async () => {
      clusterRepo.findByOrgAndIdentifier.mockResolvedValue(null);
      clusterRepo.save.mockImplementation((e: any) => ({ id: 'cluster-new', ...e }));

      await handler.execute(
        new RegisterAuroraClusterCommand(
          SEED_ORG_ID, 'sv-cluster', 'aurora-mysql', undefined, undefined,
          undefined, undefined, undefined, true, 0.5, 4,
        ),
      );

      const savedEntity = clusterRepo.save.mock.calls[0][0];
      expect(savedEntity.isServerlessV2).toBe(true);
      expect(savedEntity.minAcu).toBe(0.5);
      expect(savedEntity.maxAcu).toBe(4);
    });

    it('should default isServerlessV2 to false', async () => {
      clusterRepo.findByOrgAndIdentifier.mockResolvedValue(null);
      clusterRepo.save.mockImplementation((e: any) => ({ id: 'cluster-new', ...e }));

      await handler.execute(
        new RegisterAuroraClusterCommand(SEED_ORG_ID, 'my-cluster', 'aurora-mysql'),
      );

      const savedEntity = clusterRepo.save.mock.calls[0][0];
      expect(savedEntity.isServerlessV2).toBe(false);
    });

    it('should default isGlobalDatabase to false', async () => {
      clusterRepo.findByOrgAndIdentifier.mockResolvedValue(null);
      clusterRepo.save.mockImplementation((e: any) => ({ id: 'cluster-new', ...e }));

      await handler.execute(
        new RegisterAuroraClusterCommand(SEED_ORG_ID, 'my-cluster', 'aurora-mysql'),
      );

      const savedEntity = clusterRepo.save.mock.calls[0][0];
      expect(savedEntity.isGlobalDatabase).toBe(false);
    });

    it('should re-throw ConflictException without wrapping', async () => {
      clusterRepo.findByOrgAndIdentifier.mockResolvedValue(mockCluster());

      try {
        await handler.execute(
          new RegisterAuroraClusterCommand(SEED_ORG_ID, 'aurora-cluster-1', 'aurora-mysql'),
        );
        fail('Expected ConflictException');
      } catch (e) {
        expect(e).toBeInstanceOf(ConflictException);
        expect((e as ConflictException).message).toContain('already registered');
      }
    });

    it('should re-throw non-ConflictException errors', async () => {
      clusterRepo.findByOrgAndIdentifier.mockResolvedValue(null);
      clusterRepo.save.mockRejectedValue(new Error('DB connection failed'));

      await expect(
        handler.execute(
          new RegisterAuroraClusterCommand(SEED_ORG_ID, 'my-cluster', 'aurora-mysql'),
        ),
      ).rejects.toThrow('DB connection failed');
    });

    it('should set initial clusterStatus to available', async () => {
      clusterRepo.findByOrgAndIdentifier.mockResolvedValue(null);
      clusterRepo.save.mockImplementation((e: any) => ({ id: 'cluster-new', ...e }));

      await handler.execute(
        new RegisterAuroraClusterCommand(SEED_ORG_ID, 'my-cluster', 'aurora-mysql'),
      );

      const savedEntity = clusterRepo.save.mock.calls[0][0];
      expect(savedEntity.clusterStatus).toBe('available');
    });
  });

  describe('ListAuroraClustersHandler', () => {
    let handler: ListAuroraClustersHandler;
    let clusterRepo: any;
    let instanceRepo: any;

    const clusters = [
      mockCluster({ id: 'c1', clusterIdentifier: 'cluster-1', engineType: 'aurora-mysql', clusterStatus: 'available' }),
      mockCluster({ id: 'c2', clusterIdentifier: 'cluster-2', engineType: 'aurora-postgresql', clusterStatus: 'available' }),
      mockCluster({ id: 'c3', clusterIdentifier: 'cluster-3', engineType: 'aurora-mysql', clusterStatus: 'modifying' }),
    ];

    beforeEach(() => {
      clusterRepo = { findByOrganization: jest.fn() };
      instanceRepo = { countByCluster: jest.fn() };
      handler = new ListAuroraClustersHandler(clusterRepo, instanceRepo);
    });

    it('should list all clusters without filters', async () => {
      clusterRepo.findByOrganization.mockResolvedValue(clusters);
      instanceRepo.countByCluster.mockResolvedValue(3);

      const result = await handler.execute(new ListAuroraClustersQuery(SEED_ORG_ID));

      expect(result.clusters).toHaveLength(3);
      expect(result.total).toBe(3);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
      expect(result.totalPages).toBe(1);
    });

    it('should filter by engineType', async () => {
      clusterRepo.findByOrganization.mockResolvedValue(clusters);
      instanceRepo.countByCluster.mockResolvedValue(2);

      const result = await handler.execute(new ListAuroraClustersQuery(SEED_ORG_ID, 'aurora-mysql'));

      expect(result.clusters).toHaveLength(2);
      expect(result.total).toBe(2);
      for (const c of result.clusters) {
        expect(c.engineType).toBe('aurora-mysql');
      }
    });

    it('should filter by status', async () => {
      clusterRepo.findByOrganization.mockResolvedValue(clusters);
      instanceRepo.countByCluster.mockResolvedValue(1);

      const result = await handler.execute(new ListAuroraClustersQuery(SEED_ORG_ID, undefined, 'modifying'));

      expect(result.clusters).toHaveLength(1);
      expect(result.clusters[0].clusterStatus).toBe('modifying');
    });

    it('should filter by engineType and status', async () => {
      clusterRepo.findByOrganization.mockResolvedValue(clusters);
      instanceRepo.countByCluster.mockResolvedValue(1);

      const result = await handler.execute(
        new ListAuroraClustersQuery(SEED_ORG_ID, 'aurora-mysql', 'modifying'),
      );

      expect(result.clusters).toHaveLength(1);
    });

    it('should paginate correctly', async () => {
      clusterRepo.findByOrganization.mockResolvedValue(clusters);
      instanceRepo.countByCluster.mockResolvedValue(1);

      const result = await handler.execute(
        new ListAuroraClustersQuery(SEED_ORG_ID, undefined, undefined, 1, 2),
      );

      expect(result.clusters).toHaveLength(2);
      expect(result.total).toBe(3);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(2);
      expect(result.totalPages).toBe(2);
    });

    it('should return second page', async () => {
      clusterRepo.findByOrganization.mockResolvedValue(clusters);
      instanceRepo.countByCluster.mockResolvedValue(1);

      const result = await handler.execute(
        new ListAuroraClustersQuery(SEED_ORG_ID, undefined, undefined, 2, 2),
      );

      expect(result.clusters).toHaveLength(1);
      expect(result.page).toBe(2);
    });

    it('should return empty for page beyond range', async () => {
      clusterRepo.findByOrganization.mockResolvedValue(clusters);
      instanceRepo.countByCluster.mockResolvedValue(0);

      const result = await handler.execute(
        new ListAuroraClustersQuery(SEED_ORG_ID, undefined, undefined, 10, 5),
      );

      expect(result.clusters).toHaveLength(0);
      expect(result.total).toBe(3);
    });

    it('should add instanceCount to each cluster', async () => {
      clusterRepo.findByOrganization.mockResolvedValue([clusters[0]]);
      instanceRepo.countByCluster.mockResolvedValue(5);

      const result = await handler.execute(new ListAuroraClustersQuery(SEED_ORG_ID));

      expect(result.clusters[0].instanceCount).toBe(5);
    });

    it('should return empty result for no clusters', async () => {
      clusterRepo.findByOrganization.mockResolvedValue([]);

      const result = await handler.execute(new ListAuroraClustersQuery('org-empty'));

      expect(result.clusters).toHaveLength(0);
      expect(result.total).toBe(0);
      expect(result.totalPages).toBe(0);
    });

    it('should use default page and limit', async () => {
      clusterRepo.findByOrganization.mockResolvedValue([]);

      const result = await handler.execute(new ListAuroraClustersQuery(SEED_ORG_ID));

      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
    });

    it('should map all fields in cluster response', async () => {
      clusterRepo.findByOrganization.mockResolvedValue([clusters[0]]);
      instanceRepo.countByCluster.mockResolvedValue(2);

      const c = (await handler.execute(new ListAuroraClustersQuery(SEED_ORG_ID))).clusters[0];
      expect(c).toHaveProperty('id');
      expect(c).toHaveProperty('clusterIdentifier');
      expect(c).toHaveProperty('clusterArn');
      expect(c).toHaveProperty('engineType');
      expect(c).toHaveProperty('engineVersion');
      expect(c).toHaveProperty('clusterStatus');
      expect(c).toHaveProperty('writerInstanceId');
      expect(c).toHaveProperty('clusterEndpoint');
      expect(c).toHaveProperty('readerEndpoint');
      expect(c).toHaveProperty('isServerlessV2');
      expect(c).toHaveProperty('minAcu');
      expect(c).toHaveProperty('maxAcu');
      expect(c).toHaveProperty('isGlobalDatabase');
      expect(c).toHaveProperty('deletionProtection');
      expect(c).toHaveProperty('instanceCount');
      expect(c).toHaveProperty('organizationId');
      expect(c).toHaveProperty('lastTopologySyncAt');
      expect(c).toHaveProperty('createdAt');
      expect(c).toHaveProperty('updatedAt');
    });
  });

  describe('GetTopSQLHandler', () => {
    let handler: GetTopSQLHandler;
    let clusterRepo: any;
    let chService: any;

    const from = new Date('2026-01-01T00:00:00Z');
    const to = new Date('2026-01-02T00:00:00Z');

    beforeEach(() => {
      clusterRepo = { findById: jest.fn() };
      chService = { queryTopSQL: jest.fn() };
      handler = new GetTopSQLHandler(clusterRepo, chService);
    });

    it('should return top SQL queries', async () => {
      clusterRepo.findById.mockResolvedValue(mockCluster());
      const records = [
        {
          timestamp: '2026-01-01T10:00:00Z',
          instanceIdentifier: 'inst-1',
          sqlDigest: 'digest-1',
          sqlText: 'SELECT * FROM users',
          waitEvent: 'io',
          waitEventType: 'User IO',
          loadAas: 5.2,
          callsPerSecond: 10.5,
          avgLatencyMs: 23.4,
          rowsExamined: 1000,
          rowsSent: 50,
          dbUser: 'admin',
        },
      ];
      chService.queryTopSQL.mockResolvedValue(records);

      const result = await handler.execute(
        new GetTopSQLQuery(SEED_ORG_ID, 'cluster-001', from, to, 25),
      );

      expect(result.queries).toHaveLength(1);
      expect(result.cluster_id).toBe('cluster-001');
      expect(result.cluster_identifier).toBe('aurora-cluster-1');
      expect(result.queries[0].sqlText).toBe('SELECT * FROM users');
    });

    it('should return empty queries when cluster not found', async () => {
      clusterRepo.findById.mockResolvedValue(null);

      const result = await handler.execute(
        new GetTopSQLQuery(SEED_ORG_ID, 'nonexistent', from, to),
      );

      expect(result).toEqual({ queries: [] });
    });

    it('should return empty queries when orgId mismatch', async () => {
      clusterRepo.findById.mockResolvedValue(mockCluster({ organizationId: 'org-other' }));

      const result = await handler.execute(
        new GetTopSQLQuery(SEED_ORG_ID, 'cluster-001', from, to),
      );

      expect(result).toEqual({ queries: [] });
    });

    it('should pass correct params to chService', async () => {
      clusterRepo.findById.mockResolvedValue(mockCluster());
      chService.queryTopSQL.mockResolvedValue([]);

      await handler.execute(
        new GetTopSQLQuery(SEED_ORG_ID, 'cluster-001', from, to, 10),
      );

      expect(chService.queryTopSQL).toHaveBeenCalledWith({
        organizationId: SEED_ORG_ID,
        clusterIdentifier: 'aurora-cluster-1',
        from,
        to,
        limit: 10,
      });
    });

    it('should use default limit of 25', async () => {
      clusterRepo.findById.mockResolvedValue(mockCluster());
      chService.queryTopSQL.mockResolvedValue([]);

      await handler.execute(
        new GetTopSQLQuery(SEED_ORG_ID, 'cluster-001', from, to),
      );

      expect(chService.queryTopSQL).toHaveBeenCalledWith(
        expect.objectContaining({ limit: 25 }),
      );
    });

    it('should return ISO string timestamps in response', async () => {
      clusterRepo.findById.mockResolvedValue(mockCluster());
      chService.queryTopSQL.mockResolvedValue([]);

      const result = await handler.execute(
        new GetTopSQLQuery(SEED_ORG_ID, 'cluster-001', from, to),
      );

      expect(result.from).toBe(from.toISOString());
      expect(result.to).toBe(to.toISOString());
    });
  });

  describe('GetWaitEventsHandler', () => {
    let handler: GetWaitEventsHandler;
    let clusterRepo: any;
    let chService: any;

    const from = new Date('2026-01-01T00:00:00Z');
    const to = new Date('2026-01-02T00:00:00Z');

    beforeEach(() => {
      clusterRepo = { findById: jest.fn() };
      chService = { queryWaitEvents: jest.fn() };
      handler = new GetWaitEventsHandler(clusterRepo, chService);
    });

    it('should return wait events', async () => {
      clusterRepo.findById.mockResolvedValue(mockCluster());
      const records = [
        { waitEvent: 'io/table', waitEventType: 'User IO', totalLoad: 10.5, pct: 45.2 },
        { waitEvent: 'Aurora storage', waitEventType: 'System', totalLoad: 8.3, pct: 35.6 },
      ];
      chService.queryWaitEvents.mockResolvedValue(records);

      const result = await handler.execute(
        new GetWaitEventsQuery(SEED_ORG_ID, 'cluster-001', from, to),
      );

      expect(result.events).toHaveLength(2);
      expect(result.cluster_id).toBe('cluster-001');
    });

    it('should mark Aurora storage events correctly', async () => {
      clusterRepo.findById.mockResolvedValue(mockCluster());
      const records = [
        { waitEvent: 'Aurora storage', waitEventType: 'System', totalLoad: 5, pct: 20 },
        { waitEvent: 'Aurora storage read', waitEventType: 'System', totalLoad: 3, pct: 12 },
        { waitEvent: 'Aurora storage write', waitEventType: 'System', totalLoad: 2, pct: 8 },
        { waitEvent: 'Aurora storage sync', waitEventType: 'System', totalLoad: 1, pct: 4 },
        { waitEvent: 'Aurora redo', waitEventType: 'System', totalLoad: 4, pct: 16 },
        { waitEvent: 'Storage', waitEventType: 'System', totalLoad: 6, pct: 24 },
        { waitEvent: 'io/table', waitEventType: 'User IO', totalLoad: 4, pct: 16 },
      ];
      chService.queryWaitEvents.mockResolvedValue(records);

      const result = await handler.execute(
        new GetWaitEventsQuery(SEED_ORG_ID, 'cluster-001', from, to),
      );

      expect(result.events[0].isAuroraStorage).toBe(true);
      expect(result.events[1].isAuroraStorage).toBe(true);
      expect(result.events[2].isAuroraStorage).toBe(true);
      expect(result.events[3].isAuroraStorage).toBe(true);
      expect(result.events[4].isAuroraStorage).toBe(true);
      expect(result.events[5].isAuroraStorage).toBe(true);
      expect(result.events[6].isAuroraStorage).toBe(false);
    });

    it('should return empty events when cluster not found', async () => {
      clusterRepo.findById.mockResolvedValue(null);

      const result = await handler.execute(
        new GetWaitEventsQuery(SEED_ORG_ID, 'nonexistent', from, to),
      );

      expect(result).toEqual({ events: [] });
    });

    it('should return empty events when orgId mismatch', async () => {
      clusterRepo.findById.mockResolvedValue(mockCluster({ organizationId: 'org-other' }));

      const result = await handler.execute(
        new GetWaitEventsQuery(SEED_ORG_ID, 'cluster-001', from, to),
      );

      expect(result).toEqual({ events: [] });
    });

    it('should pass correct params to chService', async () => {
      clusterRepo.findById.mockResolvedValue(mockCluster());
      chService.queryWaitEvents.mockResolvedValue([]);

      await handler.execute(
        new GetWaitEventsQuery(SEED_ORG_ID, 'cluster-001', from, to),
      );

      expect(chService.queryWaitEvents).toHaveBeenCalledWith({
        organizationId: SEED_ORG_ID,
        clusterIdentifier: 'aurora-cluster-1',
        from,
        to,
      });
    });

    it('should return ISO string timestamps in response', async () => {
      clusterRepo.findById.mockResolvedValue(mockCluster());
      chService.queryWaitEvents.mockResolvedValue([]);

      const result = await handler.execute(
        new GetWaitEventsQuery(SEED_ORG_ID, 'cluster-001', from, to),
      );

      expect(result.from).toBe(from.toISOString());
      expect(result.to).toBe(to.toISOString());
    });

    it('should map all event fields', async () => {
      clusterRepo.findById.mockResolvedValue(mockCluster());
      const records = [
        { waitEvent: 'lock', waitEventType: 'Locks', totalLoad: 7.5, pct: 30.0 },
      ];
      chService.queryWaitEvents.mockResolvedValue(records);

      const result = await handler.execute(
        new GetWaitEventsQuery(SEED_ORG_ID, 'cluster-001', from, to),
      );

      const event = result.events[0];
      expect(event).toHaveProperty('waitEvent', 'lock');
      expect(event).toHaveProperty('waitEventType', 'Locks');
      expect(event).toHaveProperty('totalLoad', 7.5);
      expect(event).toHaveProperty('pct', 30.0);
      expect(event).toHaveProperty('isAuroraStorage', false);
    });
  });
});

describe('DeregisterAuroraClusterHandler', () => {
  let handler: DeregisterAuroraClusterHandler;
  let clusterRepo: any;
  let instanceRepo: any;

  beforeEach(() => {
    clusterRepo = { findById: jest.fn(), delete: jest.fn() };
    instanceRepo = { deleteByCluster: jest.fn(), countByCluster: jest.fn() };
    handler = new DeregisterAuroraClusterHandler(clusterRepo, instanceRepo);
  });

  it('should deregister cluster and instances', async () => {
    clusterRepo.findById.mockResolvedValue(mockCluster());
    instanceRepo.deleteByCluster.mockResolvedValue(undefined);
    instanceRepo.countByCluster.mockResolvedValue(2);

    const result = await handler.execute(new DeregisterAuroraClusterCommand(SEED_ORG_ID, 'cluster-001'));

    expect(result).toEqual({ id: 'cluster-001', deregisteredInstances: 2 });
    expect(instanceRepo.deleteByCluster).toHaveBeenCalledWith('cluster-001');
    expect(clusterRepo.delete).toHaveBeenCalledWith('cluster-001');
  });

  it('should throw NotFoundException when cluster not found', async () => {
    clusterRepo.findById.mockResolvedValue(null);
    await expect(handler.execute(new DeregisterAuroraClusterCommand(SEED_ORG_ID, 'cluster-001'))).rejects.toThrow(NotFoundException);
  });

  it('should throw NotFoundException when org mismatch', async () => {
    clusterRepo.findById.mockResolvedValue(mockCluster({ organizationId: 'other-org' }));
    await expect(handler.execute(new DeregisterAuroraClusterCommand(SEED_ORG_ID, 'cluster-001'))).rejects.toThrow(NotFoundException);
  });

  it('should re-throw NotFoundException from catch', async () => {
    clusterRepo.findById.mockRejectedValue(new NotFoundException('test'));
    await expect(handler.execute(new DeregisterAuroraClusterCommand(SEED_ORG_ID, 'cluster-001'))).rejects.toThrow(NotFoundException);
  });

  it('should re-throw generic errors', async () => {
    clusterRepo.findById.mockResolvedValue(mockCluster());
    instanceRepo.deleteByCluster.mockRejectedValue(new Error('DB fail'));
    await expect(handler.execute(new DeregisterAuroraClusterCommand(SEED_ORG_ID, 'cluster-001'))).rejects.toThrow('DB fail');
  });
});

describe('GetAcuCapacityHandler', () => {
  let handler: GetAcuCapacityHandler;
  let clusterRepo: any;
  let instanceRepo: any;
  let chService: any;

  beforeEach(() => {
    clusterRepo = { findById: jest.fn() };
    instanceRepo = { findByClusterTopologyId: jest.fn() };
    chService = { queryMetrics: jest.fn() };
    handler = new GetAcuCapacityHandler(clusterRepo, instanceRepo, chService);
  });

  it('should return null when cluster not found', async () => {
    clusterRepo.findById.mockResolvedValue(null);
    const result = await handler.execute(new GetAcuCapacityQuery(SEED_ORG_ID, 'cluster-001'));
    expect(result).toBeNull();
  });

  it('should return null when org mismatch', async () => {
    clusterRepo.findById.mockResolvedValue(mockCluster({ organizationId: 'other-org' }));
    const result = await handler.execute(new GetAcuCapacityQuery(SEED_ORG_ID, 'cluster-001'));
    expect(result).toBeNull();
  });

  it('should return non-serverless response when no serverless instances', async () => {
    clusterRepo.findById.mockResolvedValue(mockCluster());
    instanceRepo.findByClusterTopologyId.mockResolvedValue([mockInstance()]);
    const result = await handler.execute(new GetAcuCapacityQuery(SEED_ORG_ID, 'cluster-001'));
    expect(result!.isServerless).toBe(false);
    expect(result!.message).toBe('No serverless v2 instances found in this cluster');
    expect(result!.scalingHistory).toEqual([]);
  });

  it('should return serverless capacity with metrics', async () => {
    const cluster = mockCluster({ isServerlessV2: true, minAcu: 0.5, maxAcu: 4 });
    clusterRepo.findById.mockResolvedValue(cluster);
    instanceRepo.findByClusterTopologyId.mockResolvedValue([mockInstance({ isServerlessV2: true, currentAcu: 2, role: 'writer' })]);
    chService.queryMetrics.mockResolvedValue([
      { metricName: 'aurora.acu.used', instanceIdentifier: 'aurora-instance-1', avgValue: 1.5, timestamp: '2026-01-01T00:00:00Z' },
    ]);

    const result = await handler.execute(new GetAcuCapacityQuery(SEED_ORG_ID, 'cluster-001'));
    expect(result!.isServerless).toBe(true);
    expect(result!.minAcu).toBe(0.5);
    expect(result!.maxAcu).toBe(4);
    expect(result!.instances).toHaveLength(1);
    expect(result!.scalingHistory).toHaveLength(1);
    expect(result!.scalingHistory[0].avgAcu).toBe(1.5);
  });

  it('should handle ClickHouse query error gracefully', async () => {
    const cluster = mockCluster({ isServerlessV2: true, minAcu: 1, maxAcu: 8 });
    clusterRepo.findById.mockResolvedValue(cluster);
    instanceRepo.findByClusterTopologyId.mockResolvedValue([mockInstance({ isServerlessV2: true, currentAcu: 3 })]);
    chService.queryMetrics.mockRejectedValue(new Error('CH fail'));

    const result = await handler.execute(new GetAcuCapacityQuery(SEED_ORG_ID, 'cluster-001'));
    expect(result!.scalingHistory).toEqual([]);
  });
});

describe('GetAuroraEventsHandler', () => {
  let handler: GetAuroraEventsHandler;
  let clusterRepo: any;
  let chService: any;

  beforeEach(() => {
    clusterRepo = { findById: jest.fn() };
    chService = { queryEvents: jest.fn() };
    handler = new GetAuroraEventsHandler(clusterRepo, chService);
  });

  it('should return empty events when cluster not found', async () => {
    clusterRepo.findById.mockResolvedValue(null);
    const result = await handler.execute(new GetAuroraEventsQuery(SEED_ORG_ID, 'cluster-001', new Date(), new Date()));
    expect(result.events).toEqual([]);
    expect(result.total).toBe(0);
  });

  it('should return empty events when org mismatch', async () => {
    clusterRepo.findById.mockResolvedValue(mockCluster({ organizationId: 'other-org' }));
    const result = await handler.execute(new GetAuroraEventsQuery(SEED_ORG_ID, 'cluster-001', new Date(), new Date()));
    expect(result.events).toEqual([]);
  });

  it('should return events with pagination', async () => {
    clusterRepo.findById.mockResolvedValue(mockCluster());
    const events = [
      { timestamp: '2026-01-01T00:00:00Z', eventType: 'failover', eventData: '{}', severity: 'warning' },
    ];
    chService.queryEvents.mockResolvedValue({ events, total: 1 });

    const result = await handler.execute(new GetAuroraEventsQuery(SEED_ORG_ID, 'cluster-001', new Date(), new Date(), undefined, 1, 10));
    expect(result.events).toHaveLength(1);
    expect(result.total).toBe(1);
    expect(result.page).toBe(1);
    expect(result.limit).toBe(10);
    expect(result.totalPages).toBe(1);
    expect(result.cluster_id).toBe('cluster-001');
    expect(result.cluster_identifier).toBe('aurora-cluster-1');
  });

  it('should use default limit of 20', async () => {
    clusterRepo.findById.mockResolvedValue(mockCluster());
    chService.queryEvents.mockResolvedValue({ events: [], total: 0 });

    const result = await handler.execute(new GetAuroraEventsQuery(SEED_ORG_ID, 'cluster-001', new Date(), new Date()));
    expect(result.limit).toBe(20);
  });

  it('should calculate totalPages correctly', async () => {
    clusterRepo.findById.mockResolvedValue(mockCluster());
    chService.queryEvents.mockResolvedValue({ events: [], total: 45 });

    const result = await handler.execute(new GetAuroraEventsQuery(SEED_ORG_ID, 'cluster-001', new Date(), new Date(), undefined, 1, 10));
    expect(result.totalPages).toBe(5);
  });
});

describe('GetAuroraFeaturesHandler', () => {
  let handler: GetAuroraFeaturesHandler;
  let clusterRepo: any;

  beforeEach(() => {
    clusterRepo = { findById: jest.fn() };
    handler = new GetAuroraFeaturesHandler(clusterRepo);
  });

  it('should return null when cluster not found', async () => {
    clusterRepo.findById.mockResolvedValue(null);
    const result = await handler.execute(new GetAuroraFeaturesQuery(SEED_ORG_ID, 'cluster-001'));
    expect(result).toBeNull();
  });

  it('should return MySQL features correctly', async () => {
    clusterRepo.findById.mockResolvedValue(mockCluster());
    const result = await handler.execute(new GetAuroraFeaturesQuery(SEED_ORG_ID, 'cluster-001'));
    expect(result!.features).toBeDefined();
    const parallelQuery = result!.features.find((f: any) => f.name === 'parallel_query');
    expect(parallelQuery!.supported).toBe(true);
    const babelfish = result!.features.find((f: any) => f.name === 'babelfish');
    expect(babelfish!.supported).toBe(false);
  });

  it('should return PostgreSQL features correctly', async () => {
    clusterRepo.findById.mockResolvedValue(mockCluster({ engineType: 'aurora-postgresql', engineVersion: '16.6' }));
    const result = await handler.execute(new GetAuroraFeaturesQuery(SEED_ORG_ID, 'cluster-001'));
    const babelfish = result!.features.find((f: any) => f.name === 'babelfish');
    expect(babelfish!.supported).toBe(true);
    const limitless = result!.features.find((f: any) => f.name === 'limitless_database');
    expect(limitless!.supported).toBe(true);
  });

  it('should show backtrack enabled when backtrackWindow > 0', async () => {
    clusterRepo.findById.mockResolvedValue(mockCluster({ backtrackWindow: 86400 }));
    const result = await handler.execute(new GetAuroraFeaturesQuery(SEED_ORG_ID, 'cluster-001'));
    const backtrack = result!.features.find((f: any) => f.name === 'backtrack');
    expect(backtrack!.enabled).toBe(true);
    expect(backtrack!.description).toContain('86400');
  });

  it('should show serverless v2 with ACU range', async () => {
    clusterRepo.findById.mockResolvedValue(mockCluster({ isServerlessV2: true, minAcu: 0.5, maxAcu: 4 }));
    const result = await handler.execute(new GetAuroraFeaturesQuery(SEED_ORG_ID, 'cluster-001'));
    const serverless = result!.features.find((f: any) => f.name === 'serverless_v2');
    expect(serverless!.enabled).toBe(true);
    expect(serverless!.description).toContain('0.5');
    expect(serverless!.description).toContain('4');
  });

  it('should show global database when enabled', async () => {
    clusterRepo.findById.mockResolvedValue(mockCluster({ isGlobalDatabase: true, globalClusterArn: 'arn:global' }));
    const result = await handler.execute(new GetAuroraFeaturesQuery(SEED_ORG_ID, 'cluster-001'));
    const global = result!.features.find((f: any) => f.name === 'global_database');
    expect(global!.enabled).toBe(true);
    expect(global!.description).toContain('arn:global');
  });

  it('should handle engineType with "postgresql" substring', async () => {
    clusterRepo.findById.mockResolvedValue(mockCluster({ engineType: 'aurora-postgresql' }));
    const result = await handler.execute(new GetAuroraFeaturesQuery(SEED_ORG_ID, 'cluster-001'));
    const babelfish = result!.features.find((f: any) => f.name === 'babelfish');
    expect(babelfish!.supported).toBe(true);
  });

  it('should handle null engineType', async () => {
    clusterRepo.findById.mockResolvedValue(mockCluster({ engineType: null }));
    const result = await handler.execute(new GetAuroraFeaturesQuery(SEED_ORG_ID, 'cluster-001'));
    const parallelQuery = result!.features.find((f: any) => f.name === 'parallel_query');
    expect(parallelQuery!.supported).toBe(false);
  });

  it('compareVersions: equal versions', async () => {
    clusterRepo.findById.mockResolvedValue(mockCluster({ engineType: 'aurora-postgresql', engineVersion: '16.6' }));
    const result = await handler.execute(new GetAuroraFeaturesQuery(SEED_ORG_ID, 'cluster-001'));
    expect(result!.features).toBeDefined();
  });

  it('compareVersions: version less than threshold', async () => {
    clusterRepo.findById.mockResolvedValue(mockCluster({ engineType: 'aurora-postgresql', engineVersion: '15.4' }));
    const result = await handler.execute(new GetAuroraFeaturesQuery(SEED_ORG_ID, 'cluster-001'));
    const limitless = result!.features.find((f: any) => f.name === 'limitless_database');
    expect(limitless!.supported).toBe(false);
  });

  it('compareVersions: version greater than threshold', async () => {
    clusterRepo.findById.mockResolvedValue(mockCluster({ engineType: 'aurora-postgresql', engineVersion: '17.0' }));
    const result = await handler.execute(new GetAuroraFeaturesQuery(SEED_ORG_ID, 'cluster-001'));
    const limitless = result!.features.find((f: any) => f.name === 'limitless_database');
    expect(limitless!.supported).toBe(true);
  });

  it('should return 11 features total', async () => {
    clusterRepo.findById.mockResolvedValue(mockCluster());
    const result = await handler.execute(new GetAuroraFeaturesQuery(SEED_ORG_ID, 'cluster-001'));
    expect(result!.features).toHaveLength(11);
  });

  it('should handle deletion_protection enabled', async () => {
    clusterRepo.findById.mockResolvedValue(mockCluster({ deletionProtection: true }));
    const result = await handler.execute(new GetAuroraFeaturesQuery(SEED_ORG_ID, 'cluster-001'));
    const dp = result!.features.find((f: any) => f.name === 'deletion_protection');
    expect(dp!.enabled).toBe(true);
  });
});

describe('GetAuroraMetricsHandler', () => {
  let handler: GetAuroraMetricsHandler;
  let clusterRepo: any;
  let chService: any;

  const from = new Date('2026-01-01T00:00:00Z');
  const to = new Date('2026-01-02T00:00:00Z');

  beforeEach(() => {
    clusterRepo = { findById: jest.fn() };
    chService = { queryMetrics: jest.fn() };
    handler = new GetAuroraMetricsHandler(clusterRepo, chService);
  });

  it('should return empty series when cluster not found', async () => {
    clusterRepo.findById.mockResolvedValue(null);
    const result = await handler.execute(new GetAuroraMetricsQuery(SEED_ORG_ID, 'cluster-001', ['cpu'], from, to));
    expect(result).toEqual({ series: [] });
  });

  it('should return empty series when org mismatch', async () => {
    clusterRepo.findById.mockResolvedValue(mockCluster({ organizationId: 'other' }));
    const result = await handler.execute(new GetAuroraMetricsQuery(SEED_ORG_ID, 'cluster-001', ['cpu'], from, to));
    expect(result).toEqual({ series: [] });
  });

  it('should return metrics grouped by metricName', async () => {
    clusterRepo.findById.mockResolvedValue(mockCluster());
    chService.queryMetrics.mockResolvedValue([
      { metricName: 'cpu', timestamp: '2026-01-01T00:00:00Z', avgValue: 10, minValue: 5, maxValue: 20 },
      { metricName: 'cpu', timestamp: '2026-01-01T01:00:00Z', avgValue: 15, minValue: 8, maxValue: 25 },
      { metricName: 'memory', timestamp: '2026-01-01T00:00:00Z', avgValue: 50, minValue: 40, maxValue: 60 },
    ]);

    const result = await handler.execute(new GetAuroraMetricsQuery(SEED_ORG_ID, 'cluster-001', ['cpu', 'memory'], from, to, '1m'));
    expect(result.series).toHaveLength(2);
    expect(result.cluster_id).toBe('cluster-001');
    expect(result.cluster_identifier).toBe('aurora-cluster-1');
    expect(result.from).toBe(from.toISOString());
    expect(result.to).toBe(to.toISOString());
    expect(result.interval).toBe('1m');
    const cpuSeries = result.series.find((s: any) => s.metric_name === 'cpu');
    expect(cpuSeries!.data).toHaveLength(2);
    const memSeries = result.series.find((s: any) => s.metric_name === 'memory');
    expect(memSeries!.data).toHaveLength(1);
  });
});

describe('GetClusterTopologyHandler', () => {
  let handler: GetClusterTopologyHandler;
  let clusterRepo: any;
  let instanceRepo: any;

  beforeEach(() => {
    clusterRepo = { findById: jest.fn() };
    instanceRepo = { findByClusterTopologyId: jest.fn() };
    handler = new GetClusterTopologyHandler(clusterRepo, instanceRepo);
  });

  it('should return null when cluster not found', async () => {
    clusterRepo.findById.mockResolvedValue(null);
    const result = await handler.execute(new GetClusterTopologyQuery(SEED_ORG_ID, 'cluster-001'));
    expect(result).toBeNull();
  });

  it('should return topology with writer and readers', async () => {
    clusterRepo.findById.mockResolvedValue(mockCluster());
    instanceRepo.findByClusterTopologyId.mockResolvedValue([
      mockInstance({ role: 'writer' }),
      mockInstance({ id: 'inst-002', instanceIdentifier: 'reader-1', role: 'reader', promotionTier: 2 }),
    ]);

    const result = await handler.execute(new GetClusterTopologyQuery(SEED_ORG_ID, 'cluster-001'));
    expect(result!.writer).not.toBeNull();
    expect(result!.writer!.instanceId).toBe('inst-001');
    expect(result!.readers).toHaveLength(1);
    expect(result!.readers[0].promotionTier).toBe(2);
    expect(result!.topology.type).toBe('provisioned');
    expect(result!.endpoints.cluster).toBe('cluster-1.cluster-xyz.us-east-1.rds.amazonaws.com');
  });

  it('should return null writer when no writer instance', async () => {
    clusterRepo.findById.mockResolvedValue(mockCluster());
    instanceRepo.findByClusterTopologyId.mockResolvedValue([
      mockInstance({ role: 'reader' }),
    ]);

    const result = await handler.execute(new GetClusterTopologyQuery(SEED_ORG_ID, 'cluster-001'));
    expect(result!.writer).toBeNull();
    expect(result!.readers).toHaveLength(1);
  });

  it('should return serverless topology type', async () => {
    clusterRepo.findById.mockResolvedValue(mockCluster({ isServerlessV2: true, minAcu: 0.5, maxAcu: 4 }));
    instanceRepo.findByClusterTopologyId.mockResolvedValue([]);

    const result = await handler.execute(new GetClusterTopologyQuery(SEED_ORG_ID, 'cluster-001'));
    expect(result!.topology.type).toBe('serverless');
    expect(result!.topology.isGlobal).toBe(false);
  });

  it('should return global database topology', async () => {
    clusterRepo.findById.mockResolvedValue(mockCluster({ isGlobalDatabase: true, globalClusterArn: 'arn:global' }));
    instanceRepo.findByClusterTopologyId.mockResolvedValue([]);

    const result = await handler.execute(new GetClusterTopologyQuery(SEED_ORG_ID, 'cluster-001'));
    expect(result!.topology.isGlobal).toBe(true);
    expect(result!.topology.globalClusterArn).toBe('arn:global');
  });
});

describe('GetGlobalDatabaseStatusHandler', () => {
  let handler: GetGlobalDatabaseStatusHandler;
  let clusterRepo: any;
  let globalDbRepo: any;
  let chService: any;

  beforeEach(() => {
    clusterRepo = { findById: jest.fn() };
    globalDbRepo = { findByPrimaryCluster: jest.fn() };
    chService = { queryMetrics: jest.fn() };
    handler = new GetGlobalDatabaseStatusHandler(clusterRepo, globalDbRepo, chService);
  });

  it('should return null when cluster not found', async () => {
    clusterRepo.findById.mockResolvedValue(null);
    const result = await handler.execute(new GetGlobalDatabaseStatusQuery(SEED_ORG_ID, 'cluster-001'));
    expect(result).toBeNull();
  });

  it('should return non-global response when not a global database', async () => {
    clusterRepo.findById.mockResolvedValue(mockCluster({ isGlobalDatabase: false }));
    const result = await handler.execute(new GetGlobalDatabaseStatusQuery(SEED_ORG_ID, 'cluster-001'));
    expect(result!.isGlobalDatabase).toBe(false);
    expect(result!.message).toBe('This cluster is not part of a global database');
  });

  it('should return global status with replication lag', async () => {
    clusterRepo.findById.mockResolvedValue(mockCluster({ isGlobalDatabase: true, globalClusterArn: 'arn:global' }));
    globalDbRepo.findByPrimaryCluster.mockResolvedValue({
      id: 'gdb-001',
      globalClusterIdentifier: 'global-cluster',
      globalClusterArn: 'arn:global',
      primaryRegion: 'us-east-1',
      replicationStatus: 'active',
      storageEncrypted: true,
      secondaryClusters: ['secondary-1'],
      secondaryRegions: ['eu-west-1'],
      lastSyncAt: new Date(),
    });
    chService.queryMetrics.mockResolvedValue([
      { metricName: 'aurora.global.replication_lag', instanceIdentifier: 'eu-west-1', avgValue: 50, timestamp: '2026-01-01T00:00:00Z' },
    ]);

    const result = await handler.execute(new GetGlobalDatabaseStatusQuery(SEED_ORG_ID, 'cluster-001'));
    expect(result!.isGlobalDatabase).toBe(true);
    expect(result!.globalDatabase).not.toBeNull();
    expect(result!.globalDatabase!.primaryRegion).toBe('us-east-1');
    expect(result!.replicationLag).toHaveLength(1);
    expect(result!.replicationLag[0].region).toBe('eu-west-1');
  });

  it('should handle null globalDb', async () => {
    clusterRepo.findById.mockResolvedValue(mockCluster({ isGlobalDatabase: true, globalClusterArn: 'arn:global' }));
    globalDbRepo.findByPrimaryCluster.mockResolvedValue(null);
    chService.queryMetrics.mockResolvedValue([]);

    const result = await handler.execute(new GetGlobalDatabaseStatusQuery(SEED_ORG_ID, 'cluster-001'));
    expect(result!.globalDatabase).toBeNull();
  });

  it('should handle ClickHouse error gracefully', async () => {
    clusterRepo.findById.mockResolvedValue(mockCluster({ isGlobalDatabase: true, globalClusterArn: 'arn:global' }));
    globalDbRepo.findByPrimaryCluster.mockResolvedValue(null);
    chService.queryMetrics.mockRejectedValue(new Error('CH error'));

    const result = await handler.execute(new GetGlobalDatabaseStatusQuery(SEED_ORG_ID, 'cluster-001'));
    expect(result!.replicationLag).toEqual([]);
  });

  it('should handle metrics with no instanceIdentifier', async () => {
    clusterRepo.findById.mockResolvedValue(mockCluster({ isGlobalDatabase: true, globalClusterArn: 'arn:global' }));
    globalDbRepo.findByPrimaryCluster.mockResolvedValue(null);
    chService.queryMetrics.mockResolvedValue([
      { metricName: 'aurora.global.replication_lag', instanceIdentifier: null, avgValue: 10, timestamp: '2026-01-01T00:00:00Z' },
    ]);

    const result = await handler.execute(new GetGlobalDatabaseStatusQuery(SEED_ORG_ID, 'cluster-001'));
    expect(result!.replicationLag).toHaveLength(1);
    expect(result!.replicationLag[0].region).toBe('primary');
  });
});

describe('GetInstanceMetricsHandler', () => {
  let handler: GetInstanceMetricsHandler;
  let instanceRepo: any;
  let clusterRepo: any;
  let chService: any;

  const from = new Date('2026-01-01T00:00:00Z');
  const to = new Date('2026-01-02T00:00:00Z');

  beforeEach(() => {
    instanceRepo = { findById: jest.fn() };
    clusterRepo = { findById: jest.fn() };
    chService = { queryMetrics: jest.fn() };
    handler = new GetInstanceMetricsHandler(instanceRepo, clusterRepo, chService);
  });

  it('should return empty series when instance not found', async () => {
    instanceRepo.findById.mockResolvedValue(null);
    const result = await handler.execute(new GetInstanceMetricsQuery(SEED_ORG_ID, 'inst-001', ['cpu'], from, to));
    expect(result).toEqual({ series: [] });
  });

  it('should return empty series when org mismatch', async () => {
    instanceRepo.findById.mockResolvedValue(mockInstance({ organizationId: 'other' }));
    const result = await handler.execute(new GetInstanceMetricsQuery(SEED_ORG_ID, 'inst-001', ['cpu'], from, to));
    expect(result).toEqual({ series: [] });
  });

  it('should return empty series when cluster not found', async () => {
    instanceRepo.findById.mockResolvedValue(mockInstance());
    clusterRepo.findById.mockResolvedValue(null);
    const result = await handler.execute(new GetInstanceMetricsQuery(SEED_ORG_ID, 'inst-001', ['cpu'], from, to));
    expect(result).toEqual({ series: [] });
  });

  it('should return instance metrics', async () => {
    instanceRepo.findById.mockResolvedValue(mockInstance());
    clusterRepo.findById.mockResolvedValue(mockCluster());
    chService.queryMetrics.mockResolvedValue([
      { metricName: 'cpu', timestamp: '2026-01-01T00:00:00Z', avgValue: 50, minValue: 10, maxValue: 90 },
    ]);

    const result = await handler.execute(new GetInstanceMetricsQuery(SEED_ORG_ID, 'inst-001', ['cpu'], from, to, '1h'));
    expect(result.series).toHaveLength(1);
    expect(result.instance_id).toBe('inst-001');
    expect(result.instance_identifier).toBe('aurora-instance-1');
    expect(result.interval).toBe('1h');
  });
});

describe('IngestAuroraMetricsHandler', () => {
  let handler: IngestAuroraMetricsHandler;
  let chService: any;

  beforeEach(() => {
    chService = { insertMetrics: jest.fn(), insertEvents: jest.fn() };
    const clusterRepo = { findByOrgAndIdentifier: jest.fn().mockResolvedValue({ id: 'cluster-001' }) };
    handler = new IngestAuroraMetricsHandler(chService, clusterRepo as any);
  });

  it('should return zero when empty metrics', async () => {
    const result = await handler.execute(new IngestAuroraMetricsCommand(SEED_ORG_ID, 'ws-001', []));
    expect(result).toEqual({ inserted: 0, scalingEventsDetected: 0 });
  });

  it('should ingest metrics and detect no scaling events', async () => {
    const metrics = [
      { clusterIdentifier: 'c1', instanceIdentifier: 'i1', metricName: 'cpu', metricCategory: 'compute', value: 50, unit: 'percent', dimensions: {} },
    ];
    chService.insertMetrics.mockResolvedValue(undefined);

    const result = await handler.execute(new IngestAuroraMetricsCommand(SEED_ORG_ID, 'ws-001', metrics));
    expect(result.inserted).toBe(1);
    expect(result.scalingEventsDetected).toBe(0);
    expect(chService.insertMetrics).toHaveBeenCalledWith(expect.arrayContaining([
      expect.objectContaining({ metric_name: 'cpu', value: 50, organization_id: SEED_ORG_ID }),
    ]));
  });

  it('should detect scaling events for ServerlessDatabaseCapacity', async () => {
    const metrics = [
      { clusterIdentifier: 'c1', instanceIdentifier: 'i1', metricName: 'ServerlessDatabaseCapacity', metricCategory: 'capacity', value: 1, unit: 'acu', dimensions: {} },
      { clusterIdentifier: 'c1', instanceIdentifier: 'i1', metricName: 'ServerlessDatabaseCapacity', metricCategory: 'capacity', value: 4, unit: 'acu', dimensions: {} },
    ];
    chService.insertMetrics.mockResolvedValue(undefined);
    chService.insertEvents.mockResolvedValue(undefined);

    const result = await handler.execute(new IngestAuroraMetricsCommand(SEED_ORG_ID, 'ws-001', metrics));
    expect(result.scalingEventsDetected).toBe(1);
    expect(chService.insertEvents).toHaveBeenCalled();
    const eventData = JSON.parse(chService.insertEvents.mock.calls[0][0][0].event_data);
    expect(eventData.delta).toBe(3);
  });

  it('should not detect scaling events below threshold', async () => {
    const metrics = [
      { clusterIdentifier: 'c1', instanceIdentifier: 'i1', metricName: 'ServerlessDatabaseCapacity', metricCategory: 'capacity', value: 1.0, unit: 'acu', dimensions: {} },
      { clusterIdentifier: 'c1', instanceIdentifier: 'i1', metricName: 'ServerlessDatabaseCapacity', metricCategory: 'capacity', value: 1.2, unit: 'acu', dimensions: {} },
    ];
    chService.insertMetrics.mockResolvedValue(undefined);

    const result = await handler.execute(new IngestAuroraMetricsCommand(SEED_ORG_ID, 'ws-001', metrics));
    expect(result.scalingEventsDetected).toBe(0);
  });

  it('should skip scaling detection when only one data point per instance', async () => {
    const metrics = [
      { clusterIdentifier: 'c1', instanceIdentifier: 'i1', metricName: 'ServerlessDatabaseCapacity', metricCategory: 'capacity', value: 5, unit: 'acu', dimensions: {} },
    ];
    chService.insertMetrics.mockResolvedValue(undefined);

    const result = await handler.execute(new IngestAuroraMetricsCommand(SEED_ORG_ID, 'ws-001', metrics));
    expect(result.scalingEventsDetected).toBe(0);
  });

  it('should throw on insertMetrics error', async () => {
    chService.insertMetrics.mockRejectedValue(new Error('Insert fail'));
    const metrics = [
      { clusterIdentifier: 'c1', instanceIdentifier: 'i1', metricName: 'cpu', metricCategory: 'compute', value: 50, unit: 'percent', dimensions: {} },
    ];
    await expect(handler.execute(new IngestAuroraMetricsCommand(SEED_ORG_ID, 'ws-001', metrics))).rejects.toThrow('Insert fail');
  });
});

describe('IngestPerformanceInsightsHandler', () => {
  let handler: IngestPerformanceInsightsHandler;
  let chService: any;

  beforeEach(() => {
    chService = { insertQueries: jest.fn() };
    handler = new IngestPerformanceInsightsHandler(chService);
  });

  it('should return zero when empty queries', async () => {
    const result = await handler.execute(new IngestPerformanceInsightsCommand(SEED_ORG_ID, 'ws-001', 'cluster-1', []));
    expect(result).toEqual({ inserted: 0 });
  });

  it('should ingest PI queries', async () => {
    const queries = [
      {
        instanceIdentifier: 'i1', sqlDigest: 'd1', sqlText: 'SELECT 1', sqlTokenized: 'SELECT ?',
        waitEvent: 'io', waitEventType: 'User IO', loadAas: 5.0, callsPerSecond: 10, avgLatencyMs: 20,
        rowsExamined: 100, rowsSent: 10, dbUser: 'admin', clientHost: '10.0.0.1',
      },
    ];
    chService.insertQueries.mockResolvedValue(undefined);

    const result = await handler.execute(new IngestPerformanceInsightsCommand(SEED_ORG_ID, 'ws-001', 'cluster-1', queries));
    expect(result.inserted).toBe(1);
    expect(chService.insertQueries).toHaveBeenCalledWith(expect.arrayContaining([
      expect.objectContaining({ sql_digest: 'd1', sql_text: 'SELECT 1' }),
    ]));
  });

  it('should throw on insertQueries error', async () => {
    chService.insertQueries.mockRejectedValue(new Error('PI fail'));
    const queries = [
      {
        instanceIdentifier: 'i1', sqlDigest: 'd1', sqlText: 'SELECT 1', sqlTokenized: 'SELECT ?',
        waitEvent: 'io', waitEventType: 'User IO', loadAas: 5.0, callsPerSecond: 10, avgLatencyMs: 20,
        rowsExamined: 100, rowsSent: 10, dbUser: 'admin', clientHost: '10.0.0.1',
      },
    ];
    await expect(handler.execute(new IngestPerformanceInsightsCommand(SEED_ORG_ID, 'ws-001', 'cluster-1', queries))).rejects.toThrow('PI fail');
  });
});

describe('RecordFailoverEventHandler', () => {
  let handler: RecordFailoverEventHandler;
  let chService: any;

  beforeEach(() => {
    chService = { insertEvents: jest.fn() };
    handler = new RecordFailoverEventHandler(chService);
  });

  it('should record failover event', async () => {
    chService.insertEvents.mockResolvedValue(undefined);
    const result = await handler.execute(new RecordFailoverEventCommand(SEED_ORG_ID, 'cluster-1', 'writer-old', 'writer-new', 'automatic', '2026-01-01T00:00:00Z'));
    expect(result).toEqual({ recorded: true });
    expect(chService.insertEvents).toHaveBeenCalledWith([expect.objectContaining({
      event_type: 'failover',
      severity: 'warning',
    })]);
    const eventData = JSON.parse(chService.insertEvents.mock.calls[0][0][0].event_data);
    expect(eventData.previousWriter).toBe('writer-old');
    expect(eventData.newWriter).toBe('writer-new');
  });

  it('should throw on insertEvents error', async () => {
    chService.insertEvents.mockRejectedValue(new Error('CH fail'));
    await expect(handler.execute(new RecordFailoverEventCommand(SEED_ORG_ID, 'cluster-1', 'a', 'b', 'auto', '2026-01-01T00:00:00Z'))).rejects.toThrow('CH fail');
  });
});

describe('RecordScalingEventHandler', () => {
  let handler: RecordScalingEventHandler;
  let chService: any;

  beforeEach(() => {
    chService = { insertEvents: jest.fn() };
    handler = new RecordScalingEventHandler(chService);
  });

  it('should record scale_up event', async () => {
    chService.insertEvents.mockResolvedValue(undefined);
    const result = await handler.execute(new RecordScalingEventCommand(SEED_ORG_ID, 'cluster-1', 'inst-1', 2, 4, '2026-01-01T00:00:00Z'));
    expect(result).toEqual({ recorded: true });
    const eventData = JSON.parse(chService.insertEvents.mock.calls[0][0][0].event_data);
    expect(eventData.direction).toBe('scale_up');
    expect(eventData.delta).toBe(2);
  });

  it('should record scale_down event', async () => {
    chService.insertEvents.mockResolvedValue(undefined);
    await handler.execute(new RecordScalingEventCommand(SEED_ORG_ID, 'cluster-1', 'inst-1', 4, 2, '2026-01-01T00:00:00Z'));
    const eventData = JSON.parse(chService.insertEvents.mock.calls[0][0][0].event_data);
    expect(eventData.direction).toBe('scale_down');
  });

  it('should throw on insertEvents error', async () => {
    chService.insertEvents.mockRejectedValue(new Error('fail'));
    await expect(handler.execute(new RecordScalingEventCommand(SEED_ORG_ID, 'cluster-1', 'inst-1', 2, 4, '2026-01-01T00:00:00Z'))).rejects.toThrow('fail');
  });
});

describe('SyncAuroraTopologyHandler', () => {
  let handler: SyncAuroraTopologyHandler;
  let clusterRepo: any;
  let instanceRepo: any;
  let chService: any;

  beforeEach(() => {
    clusterRepo = { findById: jest.fn(), save: jest.fn() };
    instanceRepo = { findByClusterTopologyId: jest.fn(), delete: jest.fn(), save: jest.fn() };
    chService = { insertEvents: jest.fn() };
    handler = new SyncAuroraTopologyHandler(clusterRepo, instanceRepo, chService);
  });

  it('should throw NotFoundException when cluster not found', async () => {
    clusterRepo.findById.mockResolvedValue(null);
    await expect(handler.execute(new SyncAuroraTopologyCommand(SEED_ORG_ID, 'cluster-001', null, [], { clusterEndpoint: undefined }, []))).rejects.toThrow(NotFoundException);
  });

  it('should throw NotFoundException when org mismatch', async () => {
    clusterRepo.findById.mockResolvedValue(mockCluster({ organizationId: 'other' }));
    await expect(handler.execute(new SyncAuroraTopologyCommand(SEED_ORG_ID, 'cluster-001', null, [], { clusterEndpoint: undefined }, []))).rejects.toThrow(NotFoundException);
  });

  it('should detect failover and record event', async () => {
    const cluster = mockCluster({ writerInstanceId: 'old-writer' });
    clusterRepo.findById.mockResolvedValue(cluster);
    instanceRepo.findByClusterTopologyId.mockResolvedValue([]);
    instanceRepo.save.mockResolvedValue({});
    clusterRepo.save.mockResolvedValue({});
    chService.insertEvents.mockResolvedValue(undefined);

    const writer = { instanceIdentifier: 'new-writer' };
    const result = await handler.execute(new SyncAuroraTopologyCommand(SEED_ORG_ID, 'cluster-001', writer, [], { clusterEndpoint: undefined }, []));

    expect(result.failoverDetected).toBe(true);
    expect(chService.insertEvents).toHaveBeenCalled();
    const eventData = JSON.parse(chService.insertEvents.mock.calls[0][0][0].event_data);
    expect(eventData.previousWriter).toBe('old-writer');
    expect(eventData.newWriter).toBe('new-writer');
  });

  it('should add new writer instance', async () => {
    clusterRepo.findById.mockResolvedValue(mockCluster());
    instanceRepo.findByClusterTopologyId.mockResolvedValue([]);
    instanceRepo.save.mockResolvedValue({ id: 'new-inst' });
    clusterRepo.save.mockResolvedValue({});

    const writer = { instanceIdentifier: 'writer-new', instanceClass: 'db.r6g.large', availabilityZone: 'us-east-1a', status: 'available', engineVersion: '8.0', promotionTier: 0 };
    const result = await handler.execute(new SyncAuroraTopologyCommand(SEED_ORG_ID, 'cluster-001', writer, [], { clusterEndpoint: 'ep', readerEndpoint: 'ro-ep' }, ['us-east-1a']));

    expect(result.instancesAdded).toBe(1);
    expect(result.instancesRemoved).toBe(0);
  });

  it('should add new reader instance', async () => {
    clusterRepo.findById.mockResolvedValue(mockCluster());
    instanceRepo.findByClusterTopologyId.mockResolvedValue([]);
    instanceRepo.save.mockResolvedValue({});
    clusterRepo.save.mockResolvedValue({});

    const reader = { instanceIdentifier: 'reader-new', instanceClass: 'db.r6g.large' };
    const result = await handler.execute(new SyncAuroraTopologyCommand(SEED_ORG_ID, 'cluster-001', null, [reader], {}, []));

    expect(result.instancesAdded).toBe(1);
  });

  it('should remove stale instances', async () => {
    clusterRepo.findById.mockResolvedValue(mockCluster());
    instanceRepo.findByClusterTopologyId.mockResolvedValue([mockInstance({ instanceIdentifier: 'stale-inst' })]);
    instanceRepo.delete.mockResolvedValue(undefined);
    clusterRepo.save.mockResolvedValue({});

    const result = await handler.execute(new SyncAuroraTopologyCommand(SEED_ORG_ID, 'cluster-001', null, [], {}, []));

    expect(result.instancesRemoved).toBe(1);
    expect(instanceRepo.delete).toHaveBeenCalledWith('inst-001');
  });

  it('should update existing writer instance without adding', async () => {
    clusterRepo.findById.mockResolvedValue(mockCluster());
    const existingWriter = mockInstance({ instanceIdentifier: 'writer-1', role: 'writer' });
    instanceRepo.findByClusterTopologyId.mockResolvedValue([existingWriter]);
    instanceRepo.save.mockResolvedValue({});
    clusterRepo.save.mockResolvedValue({});

    const writer = { instanceIdentifier: 'writer-1', status: 'updating' };
    const result = await handler.execute(new SyncAuroraTopologyCommand(SEED_ORG_ID, 'cluster-001', writer, [], {}, []));

    expect(result.instancesAdded).toBe(0);
  });

  it('should update existing reader instance without adding', async () => {
    clusterRepo.findById.mockResolvedValue(mockCluster());
    const existingReader = mockInstance({ id: 'inst-002', instanceIdentifier: 'reader-1', role: 'reader' });
    instanceRepo.findByClusterTopologyId.mockResolvedValue([existingReader]);
    instanceRepo.save.mockResolvedValue({});
    clusterRepo.save.mockResolvedValue({});

    const reader = { instanceIdentifier: 'reader-1', status: 'available' };
    const result = await handler.execute(new SyncAuroraTopologyCommand(SEED_ORG_ID, 'cluster-001', null, [reader], {}, []));

    expect(result.instancesAdded).toBe(0);
  });

  it('should handle null writer', async () => {
    clusterRepo.findById.mockResolvedValue(mockCluster());
    instanceRepo.findByClusterTopologyId.mockResolvedValue([]);
    clusterRepo.save.mockResolvedValue({});

    const result = await handler.execute(new SyncAuroraTopologyCommand(SEED_ORG_ID, 'cluster-001', null, [], {}, []));

    expect(result.instancesAdded).toBe(0);
    expect(result.failoverDetected).toBe(false);
  });

  it('should not detect failover when no existing writerInstanceId', async () => {
    clusterRepo.findById.mockResolvedValue(mockCluster({ writerInstanceId: null }));
    instanceRepo.findByClusterTopologyId.mockResolvedValue([]);
    clusterRepo.save.mockResolvedValue({});

    const writer = { instanceIdentifier: 'new-writer' };
    const result = await handler.execute(new SyncAuroraTopologyCommand(SEED_ORG_ID, 'cluster-001', writer, [], {}, []));

    expect(result.failoverDetected).toBe(false);
  });

  it('should not detect failover when writer matches', async () => {
    clusterRepo.findById.mockResolvedValue(mockCluster({ writerInstanceId: 'writer-1' }));
    instanceRepo.findByClusterTopologyId.mockResolvedValue([]);
    clusterRepo.save.mockResolvedValue({});

    const writer = { instanceIdentifier: 'writer-1' };
    const result = await handler.execute(new SyncAuroraTopologyCommand(SEED_ORG_ID, 'cluster-001', writer, [], {}, []));

    expect(result.failoverDetected).toBe(false);
  });

  it('should re-throw NotFoundException from catch', async () => {
    clusterRepo.findById.mockRejectedValue(new NotFoundException('test'));
    await expect(handler.execute(new SyncAuroraTopologyCommand(SEED_ORG_ID, 'cluster-001', null, [], {}, []))).rejects.toThrow(NotFoundException);
  });

  it('should re-throw generic errors', async () => {
    clusterRepo.findById.mockResolvedValue(mockCluster());
    instanceRepo.findByClusterTopologyId.mockRejectedValue(new Error('DB fail'));
    await expect(handler.execute(new SyncAuroraTopologyCommand(SEED_ORG_ID, 'cluster-001', null, [], {}, []))).rejects.toThrow('DB fail');
  });

  it('should use fallback values for writer fields', async () => {
    clusterRepo.findById.mockResolvedValue(mockCluster());
    instanceRepo.findByClusterTopologyId.mockResolvedValue([]);
    instanceRepo.save.mockResolvedValue({});
    clusterRepo.save.mockResolvedValue({});

    const writer = { instanceIdentifier: 'writer-x' };
    await handler.execute(new SyncAuroraTopologyCommand(SEED_ORG_ID, 'cluster-001', writer, [], {}, []));

    const savedData = instanceRepo.save.mock.calls[0][0];
    expect(savedData.role).toBe('writer');
    expect(savedData.status).toBe('available');
    expect(savedData.promotionTier).toBe(0);
  });

  it('should use fallback values for reader fields', async () => {
    clusterRepo.findById.mockResolvedValue(mockCluster());
    instanceRepo.findByClusterTopologyId.mockResolvedValue([]);
    instanceRepo.save.mockResolvedValue({});
    clusterRepo.save.mockResolvedValue({});

    const reader = { instanceIdentifier: 'reader-x' };
    await handler.execute(new SyncAuroraTopologyCommand(SEED_ORG_ID, 'cluster-001', null, [reader], {}, []));

    const savedData = instanceRepo.save.mock.calls[0][0];
    expect(savedData.role).toBe('reader');
    expect(savedData.status).toBe('available');
    expect(savedData.promotionTier).toBe(1);
  });

  it('should update cluster with endpoints and AZs', async () => {
    const cluster = mockCluster();
    clusterRepo.findById.mockResolvedValue(cluster);
    instanceRepo.findByClusterTopologyId.mockResolvedValue([]);
    clusterRepo.save.mockResolvedValue({});

    const endpoints = { clusterEndpoint: 'new-ep', readerEndpoint: 'new-ro', customEndpoints: [{ endpoint: 'custom', targetInstances: [] }] };
    await handler.execute(new SyncAuroraTopologyCommand(SEED_ORG_ID, 'cluster-001', null, [], endpoints, ['us-east-1a', 'us-east-1b']));

    const savedCluster = clusterRepo.save.mock.calls[0][0];
    expect(savedCluster.clusterEndpoint).toBe('new-ep');
    expect(savedCluster.readerEndpoint).toBe('new-ro');
    expect(savedCluster.availabilityZones).toEqual(['us-east-1a', 'us-east-1b']);
  });

  it('should use existing cluster values when endpoints not provided', async () => {
    const cluster = mockCluster({ clusterEndpoint: 'existing-ep', readerEndpoint: 'existing-ro', customEndpoints: [] });
    clusterRepo.findById.mockResolvedValue(cluster);
    instanceRepo.findByClusterTopologyId.mockResolvedValue([]);
    clusterRepo.save.mockResolvedValue({});

    await handler.execute(new SyncAuroraTopologyCommand(SEED_ORG_ID, 'cluster-001', null, [], {}, []));

    const savedCluster = clusterRepo.save.mock.calls[0][0];
    expect(savedCluster.clusterEndpoint).toBe('existing-ep');
    expect(savedCluster.readerEndpoint).toBe('existing-ro');
  });
});

describe('UpdateAuroraClusterHandler', () => {
  let handler: UpdateAuroraClusterHandler;
  let clusterRepo: any;

  beforeEach(() => {
    clusterRepo = { findById: jest.fn(), save: jest.fn() };
    handler = new UpdateAuroraClusterHandler(clusterRepo);
  });

  it('should throw NotFoundException when cluster not found', async () => {
    clusterRepo.findById.mockResolvedValue(null);
    await expect(handler.execute(new UpdateAuroraClusterCommand('cluster-001', SEED_ORG_ID))).rejects.toThrow(NotFoundException);
  });

  it('should throw NotFoundException when org mismatch', async () => {
    clusterRepo.findById.mockResolvedValue(mockCluster({ organizationId: 'other' }));
    await expect(handler.execute(new UpdateAuroraClusterCommand('cluster-001', SEED_ORG_ID))).rejects.toThrow(NotFoundException);
  });

  it('should update cluster with provided fields', async () => {
    clusterRepo.findById.mockResolvedValue(mockCluster());
    clusterRepo.save.mockResolvedValue({ id: 'cluster-001' });

    const result = await handler.execute(new UpdateAuroraClusterCommand('cluster-001', SEED_ORG_ID, '8.0', 60, true, true, 1, 8, true));
    expect(result).toEqual({ id: 'cluster-001' });

    const savedData = clusterRepo.save.mock.calls[0][0];
    expect(savedData.engineVersion).toBe('8.0');
    expect(savedData.minAcu).toBe(1);
    expect(savedData.maxAcu).toBe(8);
    expect(savedData.deletionProtection).toBe(true);
  });

  it('should keep existing values when fields not provided', async () => {
    const existing = mockCluster({ engineVersion: '5.7', minAcu: 0.5, maxAcu: 2, deletionProtection: false });
    clusterRepo.findById.mockResolvedValue(existing);
    clusterRepo.save.mockResolvedValue({ id: 'cluster-001' });

    await handler.execute(new UpdateAuroraClusterCommand('cluster-001', SEED_ORG_ID));

    const savedData = clusterRepo.save.mock.calls[0][0];
    expect(savedData.engineVersion).toBe('5.7');
    expect(savedData.minAcu).toBe(0.5);
    expect(savedData.maxAcu).toBe(2);
  });

  it('should re-throw NotFoundException from catch', async () => {
    clusterRepo.findById.mockRejectedValue(new NotFoundException('test'));
    await expect(handler.execute(new UpdateAuroraClusterCommand('cluster-001', SEED_ORG_ID))).rejects.toThrow(NotFoundException);
  });

  it('should re-throw generic errors', async () => {
    clusterRepo.findById.mockResolvedValue(mockCluster());
    clusterRepo.save.mockRejectedValue(new Error('DB fail'));
    await expect(handler.execute(new UpdateAuroraClusterCommand('cluster-001', SEED_ORG_ID))).rejects.toThrow('DB fail');
  });
});

describe('Command classes instantiation', () => {
  it('IngestPerformanceInsightsCommand should hold all fields', () => {
    const cmd = new IngestPerformanceInsightsCommand('org-1', 'ws-1', 'cluster-1', [
      { instanceIdentifier: 'i1', sqlDigest: 'd1', sqlText: 'SELECT 1', sqlTokenized: 'SELECT ?', waitEvent: 'io', waitEventType: 'User IO', loadAas: 5, callsPerSecond: 10, avgLatencyMs: 20, rowsExamined: 100, rowsSent: 10, dbUser: 'admin', clientHost: '10.0.0.1' },
    ]);
    expect(cmd.organizationId).toBe('org-1');
    expect(cmd.clusterIdentifier).toBe('cluster-1');
    expect(cmd.queries).toHaveLength(1);
  });

  it('RecordFailoverEventCommand should hold all fields', () => {
    const cmd = new RecordFailoverEventCommand('org-1', 'cluster-1', 'old', 'new', 'auto', '2026-01-01');
    expect(cmd.previousWriter).toBe('old');
    expect(cmd.newWriter).toBe('new');
    expect(cmd.failoverType).toBe('auto');
    expect(cmd.timestamp).toBe('2026-01-01');
  });

  it('RecordScalingEventCommand should hold all fields', () => {
    const cmd = new RecordScalingEventCommand('org-1', 'cluster-1', 'inst-1', 2, 4, '2026-01-01');
    expect(cmd.instanceIdentifier).toBe('inst-1');
    expect(cmd.previousAcu).toBe(2);
    expect(cmd.newAcu).toBe(4);
  });

  it('SyncAuroraTopologyCommand should hold all fields', () => {
    const writer = { instanceIdentifier: 'w1', instanceArn: 'arn', instanceClass: 'db.r6g.large', availabilityZone: 'us-east-1a', status: 'available', engineVersion: '8.0', promotionTier: 0 };
    const readers = [{ instanceIdentifier: 'r1' }];
    const endpoints = { clusterEndpoint: 'ep', readerEndpoint: 'ro-ep', customEndpoints: [] };
    const cmd = new SyncAuroraTopologyCommand('org-1', 'cluster-1', writer, readers, endpoints, ['us-east-1a']);
    expect(cmd.writer!.instanceIdentifier).toBe('w1');
    expect(cmd.readers).toHaveLength(1);
    expect(cmd.endpoints.clusterEndpoint).toBe('ep');
    expect(cmd.availabilityZones).toEqual(['us-east-1a']);
  });

  it('SyncAuroraTopologyCommand should accept null writer', () => {
    const cmd = new SyncAuroraTopologyCommand('org-1', 'cluster-1', null, [], {}, []);
    expect(cmd.writer).toBeNull();
  });

  it('DeregisterAuroraClusterCommand should hold fields', () => {
    const cmd = new DeregisterAuroraClusterCommand('org-1', 'cluster-1');
    expect(cmd.organizationId).toBe('org-1');
    expect(cmd.clusterId).toBe('cluster-1');
  });

  it('UpdateAuroraClusterCommand should hold all optional fields', () => {
    const cmd = new UpdateAuroraClusterCommand('c1', 'org-1', '8.0', 60, true, true, 1, 8, true);
    expect(cmd.engineVersion).toBe('8.0');
    expect(cmd.minAcu).toBe(1);
    expect(cmd.maxAcu).toBe(8);
    expect(cmd.deletionProtection).toBe(true);
  });
});

describe('Commands index', () => {
  it('should export all command classes', async () => {
    const index = await import('../application/commands/index');
    expect(index.RegisterAuroraClusterCommand).toBeDefined();
    expect(index.UpdateAuroraClusterCommand).toBeDefined();
    expect(index.DeregisterAuroraClusterCommand).toBeDefined();
    expect(index.IngestAuroraMetricsCommand).toBeDefined();
    expect(index.SyncAuroraTopologyCommand).toBeDefined();
    expect(index.IngestPerformanceInsightsCommand).toBeDefined();
    expect(index.RecordFailoverEventCommand).toBeDefined();
    expect(index.RecordScalingEventCommand).toBeDefined();
  });
});
