import { Test, TestingModule } from '@nestjs/testing';
import { EventBus } from '@nestjs/cqrs';
import { NotFoundException } from '@nestjs/common';
import { SyncMetricsHandler } from '../db-postgresql/application/handlers/SyncMetrics.handler';
import { SyncMetricsCommand } from '../db-postgresql/application/commands/SyncMetrics.command';
import {
  DATABASE_INSTANCE_REPOSITORY,
  POSTGRES_METRICS_REPOSITORY,
  POSTGRES_QUERY_REPOSITORY,
  POSTGRES_TABLE_STATS_REPOSITORY,
} from '../db-postgresql/domain/repositories';
import { DatabaseInstance } from '../db-postgresql/domain/aggregates/DatabaseInstance';
import { InstanceStatus } from '../db-postgresql/domain/value-objects/InstanceStatus';
import {
  XIDWraparoundWarningEvent,
  ReplicationLagCriticalEvent,
} from '../db-postgresql/domain/events';
import { PostgreSQLMetric, PostgreSQLQueryStat, PostgreSQLTableStat } from '../db-postgresql/shared/types';

describe('SyncMetricsHandler', () => {
  let handler: SyncMetricsHandler;
  let instanceRepo: {
    findById: jest.Mock;
    save: jest.Mock;
    findByName: jest.Mock;
    findByOrgId: jest.Mock;
    findByStatus: jest.Mock;
    delete: jest.Mock;
  };
  let metricsRepo: { insertBatch: jest.Mock };
  let queryRepo: { insertBatch: jest.Mock };
  let tableStatsRepo: { insertBatch: jest.Mock };
  let eventBus: { publish: jest.Mock };

  const ORG_ID = 'a0000000-0000-0000-0000-000000000001';
  const INSTANCE_ID = 'inst-001';

  function makeReconstitutedInstance(): DatabaseInstance {
    return DatabaseInstance.reconstitute({
      id: INSTANCE_ID,
      name: 'test-instance',
      type: 'postgresql',
      connectionConfig: {
        host: 'db.example.com',
        port: 5432,
        username: 'admin',
        tlsEnabled: false,
      },
      collectionConfig: {},
      status: 'unknown',
      organizationId: ORG_ID,
    });
  }

  function makeMetric(overrides: Partial<PostgreSQLMetric> = {}): PostgreSQLMetric {
    return {
      timestamp: new Date(),
      instanceId: INSTANCE_ID,
      instanceHost: 'db.example.com',
      dbname: 'mydb',
      metricName: 'pg_connections_active',
      value: 10,
      labels: {},
      organizationId: ORG_ID,
      workspaceId: 'ws-001',
      tenantId: 'tenant-001',
      ...overrides,
    };
  }

  function makeQueryStat(overrides: Partial<PostgreSQLQueryStat> = {}): PostgreSQLQueryStat {
    return {
      timestamp: new Date(),
      instanceId: INSTANCE_ID,
      dbname: 'mydb',
      queryid: 12345,
      fingerprint: 'SELECT $1',
      queryText: 'SELECT 1',
      usename: 'admin',
      calls: 100,
      totalExecTimeMs: 50,
      minExecTimeMs: 0.5,
      maxExecTimeMs: 5,
      meanExecTimeMs: 0.5,
      stddevExecTimeMs: 0.1,
      rows: 1,
      sharedBlksHit: 10,
      sharedBlksRead: 1,
      sharedBlksDirtied: 0,
      sharedBlksWritten: 0,
      localBlksHit: 0,
      localBlksRead: 0,
      tempBlksRead: 0,
      tempBlksWritten: 0,
      blkReadTimeMs: 0,
      blkWriteTimeMs: 0,
      walRecords: 0,
      walFpi: 0,
      walBytes: 0,
      organizationId: ORG_ID,
      workspaceId: 'ws-001',
      tenantId: 'tenant-001',
      ...overrides,
    };
  }

  function makeTableStat(overrides: Partial<PostgreSQLTableStat> = {}): PostgreSQLTableStat {
    return {
      timestamp: new Date(),
      instanceId: INSTANCE_ID,
      dbname: 'mydb',
      schemaname: 'public',
      tablename: 'users',
      seqScan: 100,
      seqTupRead: 5000,
      idxScan: 200,
      idxTupFetch: 3000,
      nTupIns: 50,
      nTupUpd: 20,
      nTupDel: 5,
      nTupHotUpd: 10,
      nLiveTup: 1000,
      nDeadTup: 50,
      tableSizeBytes: 1024000,
      totalSizeBytes: 2048000,
      bloatPct: 5,
      bloatBytes: 51200,
      lastVacuum: null,
      lastAutovacuum: new Date(),
      lastAnalyze: null,
      lastAutoanalyze: new Date(),
      organizationId: ORG_ID,
      workspaceId: 'ws-001',
      tenantId: 'tenant-001',
      ...overrides,
    };
  }

  beforeEach(async () => {
    instanceRepo = {
      findById: jest.fn().mockResolvedValue(makeReconstitutedInstance()),
      save: jest.fn().mockImplementation(async (inst: DatabaseInstance) => inst),
      findByName: jest.fn(),
      findByOrgId: jest.fn(),
      findByStatus: jest.fn(),
      delete: jest.fn(),
    };

    metricsRepo = { insertBatch: jest.fn().mockResolvedValue(undefined) };
    queryRepo = { insertBatch: jest.fn().mockResolvedValue(undefined) };
    tableStatsRepo = { insertBatch: jest.fn().mockResolvedValue(undefined) };

    eventBus = { publish: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SyncMetricsHandler,
        { provide: DATABASE_INSTANCE_REPOSITORY, useValue: instanceRepo },
        { provide: POSTGRES_METRICS_REPOSITORY, useValue: metricsRepo },
        { provide: POSTGRES_QUERY_REPOSITORY, useValue: queryRepo },
        { provide: POSTGRES_TABLE_STATS_REPOSITORY, useValue: tableStatsRepo },
        { provide: EventBus, useValue: eventBus },
      ],
    }).compile();

    handler = module.get<SyncMetricsHandler>(SyncMetricsHandler);
  });

  // ---------------------------------------------------------------------------
  // Batch insert to ClickHouse repos
  // ---------------------------------------------------------------------------

  describe('batch inserts', () => {
    it('should batch insert metrics into ClickHouse metrics repo', async () => {
      const metrics = [makeMetric(), makeMetric({ metricName: 'pg_buffers_hit_ratio' })];
      const command = new SyncMetricsCommand(INSTANCE_ID, metrics, [], []);

      await handler.execute(command);

      expect(metricsRepo.insertBatch).toHaveBeenCalledWith(metrics);
    });

    it('should batch insert query stats into ClickHouse query repo', async () => {
      const queries = [makeQueryStat(), makeQueryStat({ queryid: 99999 })];
      const command = new SyncMetricsCommand(INSTANCE_ID, [], queries, []);

      await handler.execute(command);

      expect(queryRepo.insertBatch).toHaveBeenCalledWith(queries);
    });

    it('should batch insert table stats into ClickHouse tableStats repo', async () => {
      const tableStats = [makeTableStat()];
      const command = new SyncMetricsCommand(INSTANCE_ID, [], [], tableStats);

      await handler.execute(command);

      expect(tableStatsRepo.insertBatch).toHaveBeenCalledWith(tableStats);
    });

    it('should skip insertBatch calls when arrays are empty', async () => {
      const command = new SyncMetricsCommand(INSTANCE_ID, [], [], []);

      await handler.execute(command);

      expect(metricsRepo.insertBatch).not.toHaveBeenCalled();
      expect(queryRepo.insertBatch).not.toHaveBeenCalled();
      expect(tableStatsRepo.insertBatch).not.toHaveBeenCalled();
    });

    it('should batch insert all three data types in a single command', async () => {
      const metrics = [makeMetric()];
      const queries = [makeQueryStat()];
      const tableStats = [makeTableStat()];
      const command = new SyncMetricsCommand(INSTANCE_ID, metrics, queries, tableStats);

      await handler.execute(command);

      expect(metricsRepo.insertBatch).toHaveBeenCalledWith(metrics);
      expect(queryRepo.insertBatch).toHaveBeenCalledWith(queries);
      expect(tableStatsRepo.insertBatch).toHaveBeenCalledWith(tableStats);
    });
  });

  // ---------------------------------------------------------------------------
  // Instance status update
  // ---------------------------------------------------------------------------

  describe('instance status update', () => {
    it('should update instance status to HEALTHY', async () => {
      const command = new SyncMetricsCommand(
        INSTANCE_ID,
        [makeMetric()],
        [],
        [],
      );

      await handler.execute(command);

      expect(instanceRepo.save).toHaveBeenCalledTimes(1);
      const savedInstance = instanceRepo.save.mock.calls[0][0] as DatabaseInstance;
      expect(savedInstance.status.toString()).toBe('healthy');
    });

    it('should update last_seen_at timestamp', async () => {
      const beforeExecute = new Date();
      const command = new SyncMetricsCommand(
        INSTANCE_ID,
        [makeMetric()],
        [],
        [],
      );

      await handler.execute(command);

      const savedInstance = instanceRepo.save.mock.calls[0][0] as DatabaseInstance;
      expect(savedInstance.lastSeenAt).toBeDefined();
      expect(savedInstance.lastSeenAt!.getTime()).toBeGreaterThanOrEqual(
        beforeExecute.getTime(),
      );
    });
  });

  // ---------------------------------------------------------------------------
  // Threshold evaluation
  // ---------------------------------------------------------------------------

  describe('threshold evaluation', () => {
    it('should publish XIDWraparoundWarning when xid age_pct > 50%', async () => {
      const metrics = [
        makeMetric({
          metricName: 'pg_xid_age_pct',
          value: 75,
        }),
      ];
      const command = new SyncMetricsCommand(INSTANCE_ID, metrics, [], []);

      await handler.execute(command);

      // Find the XIDWraparoundWarningEvent among published events
      const xidEvents = eventBus.publish.mock.calls
        .map((call: unknown[]) => call[0])
        .filter((e: any) => e instanceof XIDWraparoundWarningEvent);

      expect(xidEvents.length).toBeGreaterThanOrEqual(1);
      expect(xidEvents[0].instanceId).toBe(INSTANCE_ID);
      expect(xidEvents[0].organizationId).toBe(ORG_ID);
      expect(xidEvents[0].xidAgePct).toBe(75);
    });

    it('should not publish XIDWraparoundWarning when xid age_pct <= 50%', async () => {
      const metrics = [
        makeMetric({
          metricName: 'pg_xid_age_pct',
          value: 30,
        }),
      ];
      const command = new SyncMetricsCommand(INSTANCE_ID, metrics, [], []);

      await handler.execute(command);

      const xidEvents = eventBus.publish.mock.calls
        .map((call: unknown[]) => call[0])
        .filter((e: any) => e instanceof XIDWraparoundWarningEvent);

      expect(xidEvents).toHaveLength(0);
    });

    it('should publish ReplicationLagCritical when lag > 30 seconds', async () => {
      const metrics = [
        makeMetric({
          metricName: 'pg_replication_lag_seconds',
          value: 45.5,
          labels: { slot_name: 'standby_slot_1' },
        }),
      ];
      const command = new SyncMetricsCommand(INSTANCE_ID, metrics, [], []);

      await handler.execute(command);

      const replEvents = eventBus.publish.mock.calls
        .map((call: unknown[]) => call[0])
        .filter((e: any) => e instanceof ReplicationLagCriticalEvent);

      expect(replEvents.length).toBeGreaterThanOrEqual(1);
      expect(replEvents[0].instanceId).toBe(INSTANCE_ID);
      expect(replEvents[0].organizationId).toBe(ORG_ID);
      expect(replEvents[0].lagSeconds).toBe(45.5);
      expect(replEvents[0].slotName).toBe('standby_slot_1');
    });

    it('should not publish ReplicationLagCritical when lag <= 30 seconds', async () => {
      const metrics = [
        makeMetric({
          metricName: 'pg_replication_lag_seconds',
          value: 15,
        }),
      ];
      const command = new SyncMetricsCommand(INSTANCE_ID, metrics, [], []);

      await handler.execute(command);

      const replEvents = eventBus.publish.mock.calls
        .map((call: unknown[]) => call[0])
        .filter((e: any) => e instanceof ReplicationLagCriticalEvent);

      expect(replEvents).toHaveLength(0);
    });

    it('should detect connection utilization > 80% (log-only threshold)', async () => {
      // Connection utilization > 80% is a log-only threshold, not an event publisher.
      // We verify it does not throw and still processes the metric.
      const metrics = [
        makeMetric({
          metricName: 'pg_connections_utilization',
          value: 92,
        }),
      ];
      const command = new SyncMetricsCommand(INSTANCE_ID, metrics, [], []);

      // Should complete without throwing
      await expect(handler.execute(command)).resolves.toBeUndefined();
    });

    it('should detect buffer cache hit ratio < 95% (log-only threshold)', async () => {
      const metrics = [
        makeMetric({
          metricName: 'pg_buffers_hit_ratio',
          value: 88,
        }),
      ];
      const command = new SyncMetricsCommand(INSTANCE_ID, metrics, [], []);

      // Should complete without throwing (only logs a warning)
      await expect(handler.execute(command)).resolves.toBeUndefined();
    });
  });

  // ---------------------------------------------------------------------------
  // Error handling
  // ---------------------------------------------------------------------------

  describe('error handling', () => {
    it('should throw NotFoundException when instance does not exist', async () => {
      instanceRepo.findById.mockResolvedValue(null);

      const command = new SyncMetricsCommand(
        INSTANCE_ID,
        [makeMetric()],
        [],
        [],
      );

      await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
      await expect(handler.execute(command)).rejects.toThrow(
        /not found/,
      );
    });

    it('should skip processing when no organizationId is in the payload', async () => {
      const metrics = [makeMetric({ organizationId: undefined as any })];
      const command = new SyncMetricsCommand(INSTANCE_ID, metrics, [], []);

      // Should return early without error
      await handler.execute(command);

      expect(instanceRepo.findById).not.toHaveBeenCalled();
      expect(metricsRepo.insertBatch).not.toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------------------
  // Persistence
  // ---------------------------------------------------------------------------

  describe('persistence', () => {
    it('should persist the updated instance via repository save', async () => {
      const command = new SyncMetricsCommand(
        INSTANCE_ID,
        [makeMetric()],
        [makeQueryStat()],
        [makeTableStat()],
      );

      await handler.execute(command);

      expect(instanceRepo.save).toHaveBeenCalledTimes(1);
    });

    it('should look up the instance by id and organizationId', async () => {
      const command = new SyncMetricsCommand(
        INSTANCE_ID,
        [makeMetric()],
        [],
        [],
      );

      await handler.execute(command);

      expect(instanceRepo.findById).toHaveBeenCalledWith(INSTANCE_ID, ORG_ID);
    });
  });
});
