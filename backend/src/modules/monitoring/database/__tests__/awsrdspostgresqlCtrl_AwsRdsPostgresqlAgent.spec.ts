import { Test, TestingModule } from '@nestjs/testing';
import { CommandBus } from '@nestjs/cqrs';
import { AwsRdsPostgresqlAgentController } from '../db-aws-rds-postgresql/presentation/controllers/AwsRdsPostgresqlAgent.controller';
import { ApiKeyGuard } from '@/modules/api-keys/guards/ApiKey.guard';
import { IngestAgentMetricsCommand } from '../db-aws-rds-postgresql/application/commands/ingest-agent-metrics.command';

const SEED_ORG_ID = 'a0000000-0000-0000-0000-000000000001';
const ALT_ORG_ID = 'b0000000-0000-0000-0000-000000000002';

function buildDto(overrides: Record<string, unknown> = {}) {
  return {
    pgStatActivity: {
      totalConnections: 20,
      activeConnections: 8,
      idleConnections: 10,
      idleInTransaction: 1,
      maxConnections: 100,
      waitingConnections: 1,
    },
    pgStatDatabase: [
      {
        databaseName: 'appdb',
        xactCommit: 1000,
        xactRollback: 5,
        blksRead: 100,
        blksHit: 5000,
        tupReturned: 10000,
        tupFetched: 8000,
        tupInserted: 100,
        tupUpdated: 50,
        tupDeleted: 20,
        conflicts: 1,
        deadlocks: 0,
        tempFiles: 2,
        tempBytes: 4096,
      },
    ],
    pgStatBgwriter: {
      checkpointsTimed: 20,
      checkpointsReq: 3,
      checkpointWriteTimeMs: 200,
      checkpointSyncTimeMs: 100,
      buffersCheckpoint: 1000,
      buffersClean: 200,
      buffersBackend: 300,
      buffersAlloc: 400,
    },
    pgStatWal: {
      walRecords: 5000,
      walFpi: 50,
      walBytes: 10485760,
      walBuffersFull: 10,
      walWriteMs: 400,
      walSyncMs: 200,
      walWrite: 100,
      walSync: 100,
    },
    pgStatStatements: [
      {
        queryId: 'q-42',
        queryText: 'SELECT * FROM users WHERE id = $1',
        databaseName: 'appdb',
        user: 'app_user',
        calls: 500,
        totalExecTimeMs: 2500,
        meanExecTimeMs: 5,
        rowsProcessed: 500,
        sharedBlksHit: 450,
        sharedBlksRead: 50,
        tempBlksRead: 5,
        tempBlksWritten: 2,
        blkReadTimeMs: 10,
        blkWriteTimeMs: 5,
        walRecords: 25,
        walBytes: 2048,
        deadlocks: 0,
      },
    ],
    pgStatReplication: [
      {
        applicationName: 'walreceiver',
        clientAddr: '10.0.1.5',
        state: 'streaming',
        sentLsn: '0/10000000',
        writeLsn: '0/10000000',
        flushLsn: '0/10000000',
        replayLsn: '0/0F000000',
        writeLagMs: 5,
        flushLagMs: 10,
        replayLagMs: 15,
        slotName: 'slot-1',
      },
    ],
    pgStatUserTables: [
      {
        schemaName: 'public',
        tableName: 'orders',
        seqScan: 100,
        idxScan: 500,
        nTupIns: 10,
        nTupUpd: 20,
        nTupDel: 5,
        nLiveTup: 5000,
        nDeadTup: 50,
        lastVacuum: null,
        lastAutovacuum: '2025-01-01T00:00:00Z',
        lastAnalyze: '2025-01-02T00:00:00Z',
        lastAutoanalyze: null,
        vacuumCount: 1,
        autovacuumCount: 3,
        analyzeCount: 2,
        autoanalyzeCount: 1,
      },
    ],
    pgLocks: [
      { lockType: 'transactionid', mode: 'ExclusiveLock', count: 2, waitingCount: 1 },
    ],
    metrics: [
      { metricName: 'custom_gauge', value: 99, unit: 'count', dimensions: { host: 'db-1' }, timestamp: '2025-01-01T00:00:00Z' },
    ],
    timestamp: '2025-01-01T00:00:00Z',
    ...overrides,
  };
}

describe('AwsRdsPostgresqlAgentController (mapping)', () => {
  let controller: AwsRdsPostgresqlAgentController;
  const mockCommandBus = { execute: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AwsRdsPostgresqlAgentController],
      providers: [{ provide: CommandBus, useValue: mockCommandBus }],
    })
      .overrideGuard(ApiKeyGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AwsRdsPostgresqlAgentController>(AwsRdsPostgresqlAgentController);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // --------------------------------------------------------------------------
  // Organization resolution priority
  // --------------------------------------------------------------------------

  describe('organizationId resolution', () => {
    it('should prefer req.user.organizationId over apiKey.organizationId', async () => {
      mockCommandBus.execute.mockResolvedValue({});
      const req = {
        user: { organizationId: SEED_ORG_ID },
        apiKey: { organizationId: ALT_ORG_ID, workspaceId: 'ws-1' },
      };

      await controller.ingestAgentMetrics('inst-1', buildDto(), req as any);

      const cmd = mockCommandBus.execute.mock.calls[0][0] as IngestAgentMetricsCommand;
      expect(cmd.organizationId).toBe(SEED_ORG_ID);
    });

    it('should fall back to apiKey.organizationId when user is undefined', async () => {
      mockCommandBus.execute.mockResolvedValue({});
      const req = { apiKey: { organizationId: ALT_ORG_ID, workspaceId: 'ws-2' } };

      await controller.ingestAgentMetrics('inst-1', buildDto(), req as any);

      const cmd = mockCommandBus.execute.mock.calls[0][0] as IngestAgentMetricsCommand;
      expect(cmd.organizationId).toBe(ALT_ORG_ID);
    });

    it('should return empty string when neither user nor apiKey present', async () => {
      mockCommandBus.execute.mockResolvedValue({});
      const req = {} as any;

      await controller.ingestAgentMetrics('inst-1', buildDto(), req);

      const cmd = mockCommandBus.execute.mock.calls[0][0] as IngestAgentMetricsCommand;
      expect(cmd.organizationId).toBe('');
    });
  });

  // --------------------------------------------------------------------------
  // pgStatActivity mapping
  // --------------------------------------------------------------------------

  describe('pgStatActivity mapping', () => {
    it('should map all six activity fields', async () => {
      mockCommandBus.execute.mockResolvedValue({});
      const req = { apiKey: { organizationId: SEED_ORG_ID } };

      await controller.ingestAgentMetrics('inst-1', buildDto(), req as any);

      const payload = mockCommandBus.execute.mock.calls[0][0].payload;
      expect(payload.pgStatActivity).toEqual({
        totalConnections: 20,
        activeConnections: 8,
        idleConnections: 10,
        idleInTransaction: 1,
        maxConnections: 100,
        waitingConnections: 1,
      });
    });
  });

  // --------------------------------------------------------------------------
  // pgStatDatabase mapping
  // --------------------------------------------------------------------------

  describe('pgStatDatabase mapping', () => {
    it('should map all database stat fields per entry', async () => {
      mockCommandBus.execute.mockResolvedValue({});
      const req = { apiKey: { organizationId: SEED_ORG_ID } };

      await controller.ingestAgentMetrics('inst-1', buildDto(), req as any);

      const db = mockCommandBus.execute.mock.calls[0][0].payload.pgStatDatabase[0];
      expect(db.databaseName).toBe('appdb');
      expect(db.xactCommit).toBe(1000);
      expect(db.xactRollback).toBe(5);
      expect(db.blksRead).toBe(100);
      expect(db.blksHit).toBe(5000);
      expect(db.tupReturned).toBe(10000);
      expect(db.tupFetched).toBe(8000);
      expect(db.tupInserted).toBe(100);
      expect(db.tupUpdated).toBe(50);
      expect(db.tupDeleted).toBe(20);
      expect(db.conflicts).toBe(1);
      expect(db.deadlocks).toBe(0);
      expect(db.tempFiles).toBe(2);
      expect(db.tempBytes).toBe(4096);
    });

    it('should map multiple database entries', async () => {
      const dto = buildDto({
        pgStatDatabase: [
          { databaseName: 'db1', xactCommit: 1, xactRollback: 0, blksRead: 0, blksHit: 0, tupReturned: 0, tupFetched: 0, tupInserted: 0, tupUpdated: 0, tupDeleted: 0, conflicts: 0, deadlocks: 0, tempFiles: 0, tempBytes: 0 },
          { databaseName: 'db2', xactCommit: 2, xactRollback: 0, blksRead: 0, blksHit: 0, tupReturned: 0, tupFetched: 0, tupInserted: 0, tupUpdated: 0, tupDeleted: 0, conflicts: 0, deadlocks: 0, tempFiles: 0, tempBytes: 0 },
        ],
      });
      mockCommandBus.execute.mockResolvedValue({});
      const req = { apiKey: { organizationId: SEED_ORG_ID } };

      await controller.ingestAgentMetrics('inst-1', dto, req as any);

      const dbs = mockCommandBus.execute.mock.calls[0][0].payload.pgStatDatabase;
      expect(dbs).toHaveLength(2);
      expect(dbs[0].databaseName).toBe('db1');
      expect(dbs[1].databaseName).toBe('db2');
    });
  });

  // --------------------------------------------------------------------------
  // pgStatBgwriter mapping
  // --------------------------------------------------------------------------

  describe('pgStatBgwriter mapping', () => {
    it('should map all eight bgwriter fields', async () => {
      mockCommandBus.execute.mockResolvedValue({});
      const req = { apiKey: { organizationId: SEED_ORG_ID } };

      await controller.ingestAgentMetrics('inst-1', buildDto(), req as any);

      const bg = mockCommandBus.execute.mock.calls[0][0].payload.pgStatBgwriter;
      expect(bg).toEqual({
        checkpointsTimed: 20,
        checkpointsReq: 3,
        checkpointWriteTimeMs: 200,
        checkpointSyncTimeMs: 100,
        buffersCheckpoint: 1000,
        buffersClean: 200,
        buffersBackend: 300,
        buffersAlloc: 400,
      });
    });
  });

  // --------------------------------------------------------------------------
  // pgStatWal mapping
  // --------------------------------------------------------------------------

  describe('pgStatWal mapping', () => {
    it('should map all eight WAL fields', async () => {
      mockCommandBus.execute.mockResolvedValue({});
      const req = { apiKey: { organizationId: SEED_ORG_ID } };

      await controller.ingestAgentMetrics('inst-1', buildDto(), req as any);

      const wal = mockCommandBus.execute.mock.calls[0][0].payload.pgStatWal;
      expect(wal).toEqual({
        walRecords: 5000,
        walFpi: 50,
        walBytes: 10485760,
        walBuffersFull: 10,
        walWriteMs: 400,
        walSyncMs: 200,
        walWrite: 100,
        walSync: 100,
      });
    });
  });

  // --------------------------------------------------------------------------
  // pgStatStatements mapping
  // --------------------------------------------------------------------------

  describe('pgStatStatements mapping', () => {
    it('should map all statement fields per entry', async () => {
      mockCommandBus.execute.mockResolvedValue({});
      const req = { apiKey: { organizationId: SEED_ORG_ID } };

      await controller.ingestAgentMetrics('inst-1', buildDto(), req as any);

      const s = mockCommandBus.execute.mock.calls[0][0].payload.pgStatStatements[0];
      expect(s.queryId).toBe('q-42');
      expect(s.queryText).toBe('SELECT * FROM users WHERE id = $1');
      expect(s.databaseName).toBe('appdb');
      expect(s.user).toBe('app_user');
      expect(s.calls).toBe(500);
      expect(s.totalExecTimeMs).toBe(2500);
      expect(s.meanExecTimeMs).toBe(5);
      expect(s.rowsProcessed).toBe(500);
      expect(s.sharedBlksHit).toBe(450);
      expect(s.sharedBlksRead).toBe(50);
      expect(s.tempBlksRead).toBe(5);
      expect(s.tempBlksWritten).toBe(2);
      expect(s.blkReadTimeMs).toBe(10);
      expect(s.blkWriteTimeMs).toBe(5);
      expect(s.walRecords).toBe(25);
      expect(s.walBytes).toBe(2048);
      expect(s.deadlocks).toBe(0);
    });
  });

  // --------------------------------------------------------------------------
  // pgStatReplication mapping
  // --------------------------------------------------------------------------

  describe('pgStatReplication mapping', () => {
    it('should map all replication fields including slotName', async () => {
      mockCommandBus.execute.mockResolvedValue({});
      const req = { apiKey: { organizationId: SEED_ORG_ID } };

      await controller.ingestAgentMetrics('inst-1', buildDto(), req as any);

      const r = mockCommandBus.execute.mock.calls[0][0].payload.pgStatReplication[0];
      expect(r.applicationName).toBe('walreceiver');
      expect(r.clientAddr).toBe('10.0.1.5');
      expect(r.state).toBe('streaming');
      expect(r.sentLsn).toBe('0/10000000');
      expect(r.writeLsn).toBe('0/10000000');
      expect(r.flushLsn).toBe('0/10000000');
      expect(r.replayLsn).toBe('0/0F000000');
      expect(r.writeLagMs).toBe(5);
      expect(r.flushLagMs).toBe(10);
      expect(r.replayLagMs).toBe(15);
      expect(r.slotName).toBe('slot-1');
    });
  });

  // --------------------------------------------------------------------------
  // pgStatUserTables mapping
  // --------------------------------------------------------------------------

  describe('pgStatUserTables mapping', () => {
    it('should map all user-table stat fields', async () => {
      mockCommandBus.execute.mockResolvedValue({});
      const req = { apiKey: { organizationId: SEED_ORG_ID } };

      await controller.ingestAgentMetrics('inst-1', buildDto(), req as any);

      const t = mockCommandBus.execute.mock.calls[0][0].payload.pgStatUserTables[0];
      expect(t.schemaName).toBe('public');
      expect(t.tableName).toBe('orders');
      expect(t.seqScan).toBe(100);
      expect(t.idxScan).toBe(500);
      expect(t.nTupIns).toBe(10);
      expect(t.nTupUpd).toBe(20);
      expect(t.nTupDel).toBe(5);
      expect(t.nLiveTup).toBe(5000);
      expect(t.nDeadTup).toBe(50);
      expect(t.lastVacuum).toBeNull();
      expect(t.lastAutovacuum).toBe('2025-01-01T00:00:00Z');
      expect(t.lastAnalyze).toBe('2025-01-02T00:00:00Z');
      expect(t.lastAutoanalyze).toBeNull();
      expect(t.vacuumCount).toBe(1);
      expect(t.autovacuumCount).toBe(3);
      expect(t.analyzeCount).toBe(2);
      expect(t.autoanalyzeCount).toBe(1);
    });
  });

  // --------------------------------------------------------------------------
  // pgLocks mapping
  // --------------------------------------------------------------------------

  describe('pgLocks mapping', () => {
    it('should map lock fields', async () => {
      mockCommandBus.execute.mockResolvedValue({});
      const req = { apiKey: { organizationId: SEED_ORG_ID } };

      await controller.ingestAgentMetrics('inst-1', buildDto(), req as any);

      const l = mockCommandBus.execute.mock.calls[0][0].payload.pgLocks[0];
      expect(l.lockType).toBe('transactionid');
      expect(l.mode).toBe('ExclusiveLock');
      expect(l.count).toBe(2);
      expect(l.waitingCount).toBe(1);
    });
  });

  // --------------------------------------------------------------------------
  // generic metrics mapping
  // --------------------------------------------------------------------------

  describe('metrics mapping', () => {
    it('should default undefined dimensions to empty object', async () => {
      const dto = buildDto({
        metrics: [{ metricName: 'm', value: 1, unit: 'count', dimensions: undefined, timestamp: '2025-01-01T00:00:00Z' }],
      });
      mockCommandBus.execute.mockResolvedValue({});
      const req = { apiKey: { organizationId: SEED_ORG_ID } };

      await controller.ingestAgentMetrics('inst-1', dto, req as any);

      const m = mockCommandBus.execute.mock.calls[0][0].payload.metrics[0];
      expect(m.dimensions).toEqual({});
    });

    it('should pass dimensions through when provided', async () => {
      mockCommandBus.execute.mockResolvedValue({});
      const req = { apiKey: { organizationId: SEED_ORG_ID } };

      await controller.ingestAgentMetrics('inst-1', buildDto(), req as any);

      const m = mockCommandBus.execute.mock.calls[0][0].payload.metrics[0];
      expect(m.dimensions).toEqual({ host: 'db-1' });
    });
  });

  // --------------------------------------------------------------------------
  // Command construction
  // --------------------------------------------------------------------------

  describe('IngestAgentMetricsCommand construction', () => {
    it('should build command with instanceId, organizationId, workspaceId, and timestamp', async () => {
      mockCommandBus.execute.mockResolvedValue({ metricsInserted: 5, queriesInserted: 1 });
      const req = { apiKey: { organizationId: SEED_ORG_ID, workspaceId: 'ws-9' } };

      const result = await controller.ingestAgentMetrics('inst-777', buildDto(), req as any);

      const cmd = mockCommandBus.execute.mock.calls[0][0] as IngestAgentMetricsCommand;
      expect(cmd).toBeInstanceOf(IngestAgentMetricsCommand);
      expect(cmd.instanceId).toBe('inst-777');
      expect(cmd.organizationId).toBe(SEED_ORG_ID);
      expect(cmd.workspaceId).toBe('ws-9');
      expect(cmd.payload.timestamp).toBe('2025-01-01T00:00:00Z');
      expect(result).toEqual({ metricsInserted: 5, queriesInserted: 1 });
    });

    it('should propagate commandBus result unchanged', async () => {
      const expected = { custom: 'result', count: 42 };
      mockCommandBus.execute.mockResolvedValue(expected);
      const req = { apiKey: { organizationId: SEED_ORG_ID } };

      const result = await controller.ingestAgentMetrics('inst-1', buildDto(), req as any);

      expect(result).toBe(expected);
    });
  });
});
