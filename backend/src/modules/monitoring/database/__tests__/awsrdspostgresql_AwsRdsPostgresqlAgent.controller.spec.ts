import { Test, TestingModule } from '@nestjs/testing';
import { CommandBus } from '@nestjs/cqrs';
import { AwsRdsPostgresqlAgentController } from '../db-aws-rds-postgresql/presentation/controllers/AwsRdsPostgresqlAgent.controller';
import { ApiKeyGuard } from '@/modules/api-keys/guards/ApiKey.guard';

const SEED_ORG_ID = 'a0000000-0000-0000-0000-000000000001';

const fullDto = {
  pgStatActivity: {
    totalConnections: 10,
    activeConnections: 5,
    idleConnections: 3,
    idleInTransaction: 1,
    maxConnections: 100,
    waitingConnections: 1,
  },
  pgStatDatabase: [
    {
      databaseName: 'mydb',
      xactCommit: 100,
      xactRollback: 2,
      blksRead: 50,
      blksHit: 500,
      tupReturned: 1000,
      tupFetched: 800,
      tupInserted: 10,
      tupUpdated: 5,
      tupDeleted: 2,
      conflicts: 0,
      deadlocks: 0,
      tempFiles: 0,
      tempBytes: 0,
    },
  ],
  pgStatBgwriter: {
    checkpointsTimed: 10,
    checkpointsReq: 2,
    checkpointWriteTimeMs: 100,
    checkpointSyncTimeMs: 50,
    buffersCheckpoint: 500,
    buffersClean: 100,
    buffersBackend: 200,
    buffersAlloc: 300,
  },
  pgStatWal: {
    walRecords: 1000,
    walFpi: 10,
    walBytes: 2048576,
    walBuffersFull: 5,
    walWriteMs: 200,
    walSyncMs: 100,
    walWrite: 50,
    walSync: 50,
  },
  pgStatStatements: [
    {
      queryId: 'q1',
      queryText: 'SELECT 1',
      databaseName: 'mydb',
      user: 'admin',
      calls: 100,
      totalExecTimeMs: 500,
      meanExecTimeMs: 5,
      rowsProcessed: 100,
      sharedBlksHit: 50,
      sharedBlksRead: 5,
      tempBlksRead: 0,
      tempBlksWritten: 0,
      blkReadTimeMs: 1,
      blkWriteTimeMs: 1,
      walRecords: 10,
      walBytes: 1024,
      deadlocks: 0,
    },
  ],
  pgStatReplication: [
    {
      applicationName: 'replica_app',
      clientAddr: '10.0.0.2',
      state: 'streaming',
      sentLsn: '0/1A000028',
      writeLsn: '0/1A000028',
      flushLsn: '0/1A000028',
      replayLsn: '0/1A000020',
      writeLagMs: 10,
      flushLagMs: 20,
      replayLagMs: 30,
      slotName: 'replica_slot',
    },
  ],
  pgStatUserTables: [
    {
      schemaName: 'public',
      tableName: 'users',
      seqScan: 500,
      idxScan: 200,
      nTupIns: 10,
      nTupUpd: 5,
      nTupDel: 2,
      nLiveTup: 1000,
      nDeadTup: 50,
      lastVacuum: null,
      lastAutovacuum: '2025-01-01T00:00:00Z',
      lastAnalyze: null,
      lastAutoanalyze: '2025-01-01T00:00:00Z',
      vacuumCount: 0,
      autovacuumCount: 5,
      analyzeCount: 0,
      autoanalyzeCount: 3,
    },
  ],
  pgLocks: [
    { lockType: 'relation', mode: 'AccessShareLock', count: 5, waitingCount: 1 },
  ],
  metrics: [
    { metricName: 'custom_metric', value: 42, unit: 'count', dimensions: { env: 'prod' }, timestamp: '2025-01-01T00:00:00Z' },
  ],
  timestamp: '2025-01-01T00:00:00Z',
};

describe('AwsRdsPostgresqlAgentController', () => {
  let controller: AwsRdsPostgresqlAgentController;
  const mockCommandBus = { execute: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AwsRdsPostgresqlAgentController],
      providers: [
        { provide: CommandBus, useValue: mockCommandBus },
      ],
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

  describe('ingestAgentMetrics', () => {
    it('should construct and execute IngestAgentMetricsCommand with full payload', async () => {
      const req = {
        user: { organizationId: SEED_ORG_ID },
        apiKey: { organizationId: SEED_ORG_ID, workspaceId: 'ws-1' },
      };
      mockCommandBus.execute.mockResolvedValue({ metricsInserted: 30, queriesInserted: 1 });

      const result = await controller.ingestAgentMetrics('inst-1', fullDto, req as any);

      const cmd = mockCommandBus.execute.mock.calls[0][0];
      expect(cmd.instanceId).toBe('inst-1');
      expect(cmd.organizationId).toBe(SEED_ORG_ID);
      expect(cmd.workspaceId).toBe('ws-1');
      expect(cmd.payload.pgStatActivity.totalConnections).toBe(10);
      expect(cmd.payload.pgStatDatabase).toHaveLength(1);
      expect(cmd.payload.pgStatDatabase[0].databaseName).toBe('mydb');
      expect(cmd.payload.pgStatBgwriter.checkpointsTimed).toBe(10);
      expect(cmd.payload.pgStatWal.walRecords).toBe(1000);
      expect(cmd.payload.pgStatStatements).toHaveLength(1);
      expect(cmd.payload.pgStatStatements[0].queryText).toBe('SELECT 1');
      expect(cmd.payload.pgStatReplication).toHaveLength(1);
      expect(cmd.payload.pgStatReplication[0].applicationName).toBe('replica_app');
      expect(cmd.payload.pgStatUserTables).toHaveLength(1);
      expect(cmd.payload.pgStatUserTables[0].tableName).toBe('users');
      expect(cmd.payload.pgLocks).toHaveLength(1);
      expect(cmd.payload.pgLocks[0].lockType).toBe('relation');
      expect(cmd.payload.metrics).toHaveLength(1);
      expect(cmd.payload.metrics[0].metricName).toBe('custom_metric');
      expect(cmd.payload.timestamp).toBe('2025-01-01T00:00:00Z');
      expect(result).toEqual({ metricsInserted: 30, queriesInserted: 1 });
    });

    it('should fallback to empty workspaceId when apiKey has no workspaceId', async () => {
      const req = {
        user: { organizationId: SEED_ORG_ID },
        apiKey: { organizationId: SEED_ORG_ID },
      };
      mockCommandBus.execute.mockResolvedValue({ metricsInserted: 0, queriesInserted: 0 });

      await controller.ingestAgentMetrics('inst-1', fullDto, req as any);

      const cmd = mockCommandBus.execute.mock.calls[0][0];
      expect(cmd.workspaceId).toBe('');
    });

    it('should fallback to empty workspaceId when apiKey is undefined', async () => {
      const req = {
        user: { organizationId: SEED_ORG_ID },
      };
      mockCommandBus.execute.mockResolvedValue({ metricsInserted: 0, queriesInserted: 0 });

      await controller.ingestAgentMetrics('inst-1', fullDto, req as any);

      const cmd = mockCommandBus.execute.mock.calls[0][0];
      expect(cmd.workspaceId).toBe('');
    });

    it('should handle metrics with undefined dimensions', async () => {
      const dtoWithUndefinedDimensions = {
        ...fullDto,
        metrics: [
          { metricName: 'm1', value: 1, unit: 'count', dimensions: undefined, timestamp: '2025-01-01T00:00:00Z' },
        ],
      };
      const req = {
        user: { organizationId: SEED_ORG_ID },
        apiKey: { organizationId: SEED_ORG_ID, workspaceId: 'ws-1' },
      };
      mockCommandBus.execute.mockResolvedValue({ metricsInserted: 1, queriesInserted: 0 });

      await controller.ingestAgentMetrics('inst-1', dtoWithUndefinedDimensions, req as any);

      const cmd = mockCommandBus.execute.mock.calls[0][0];
      expect(cmd.payload.metrics[0].dimensions).toEqual({});
    });

    it('should handle empty arrays in payload', async () => {
      const emptyDto = {
        ...fullDto,
        pgStatDatabase: [],
        pgStatStatements: [],
        pgStatReplication: [],
        pgStatUserTables: [],
        pgLocks: [],
        metrics: [],
      };
      const req = {
        user: { organizationId: SEED_ORG_ID },
        apiKey: { organizationId: SEED_ORG_ID, workspaceId: 'ws-1' },
      };
      mockCommandBus.execute.mockResolvedValue({ metricsInserted: 20, queriesInserted: 0 });

      await controller.ingestAgentMetrics('inst-1', emptyDto, req as any);

      const cmd = mockCommandBus.execute.mock.calls[0][0];
      expect(cmd.payload.pgStatDatabase).toEqual([]);
      expect(cmd.payload.pgStatStatements).toEqual([]);
      expect(cmd.payload.pgStatReplication).toEqual([]);
    });

    it('should correctly map replication slotName', async () => {
      const req = {
        user: { organizationId: SEED_ORG_ID },
        apiKey: { organizationId: SEED_ORG_ID, workspaceId: 'ws-1' },
      };
      mockCommandBus.execute.mockResolvedValue({ metricsInserted: 0, queriesInserted: 0 });

      await controller.ingestAgentMetrics('inst-1', fullDto, req as any);

      const cmd = mockCommandBus.execute.mock.calls[0][0];
      expect(cmd.payload.pgStatReplication[0].slotName).toBe('replica_slot');
    });
  });
});
