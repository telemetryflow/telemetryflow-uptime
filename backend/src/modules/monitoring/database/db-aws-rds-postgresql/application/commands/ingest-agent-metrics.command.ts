export interface AgentMetricEntry {
  metricName: string;
  value: number;
  unit: string;
  dimensions: Record<string, string>;
  timestamp?: string;
}

export interface AgentPgStatStatementsEntry {
  queryId: string;
  queryText: string;
  databaseName: string;
  user: string;
  calls: number;
  totalExecTimeMs: number;
  meanExecTimeMs: number;
  rowsProcessed: number;
  sharedBlksHit: number;
  sharedBlksRead: number;
  tempBlksRead: number;
  tempBlksWritten: number;
  blkReadTimeMs: number;
  blkWriteTimeMs: number;
  walRecords: number;
  walBytes: number;
  deadlocks: number;
}

export interface AgentPgStatReplicationEntry {
  applicationName: string;
  clientAddr: string;
  state: string;
  sentLsn: string;
  writeLsn: string;
  flushLsn: string;
  replayLsn: string;
  writeLagMs: number;
  flushLagMs: number;
  replayLagMs: number;
  slotName?: string;
}

export interface AgentMetricsPayload {
  pgStatActivity: {
    totalConnections: number;
    activeConnections: number;
    idleConnections: number;
    idleInTransaction: number;
    maxConnections: number;
    waitingConnections: number;
  };
  pgStatDatabase: Array<{
    databaseName: string;
    xactCommit: number;
    xactRollback: number;
    blksRead: number;
    blksHit: number;
    tupReturned: number;
    tupFetched: number;
    tupInserted: number;
    tupUpdated: number;
    tupDeleted: number;
    conflicts: number;
    deadlocks: number;
    tempFiles: number;
    tempBytes: number;
  }>;
  pgStatBgwriter: {
    checkpointsTimed: number;
    checkpointsReq: number;
    checkpointWriteTimeMs: number;
    checkpointSyncTimeMs: number;
    buffersCheckpoint: number;
    buffersClean: number;
    buffersBackend: number;
    buffersAlloc: number;
  };
  pgStatWal: {
    walRecords: number;
    walFpi: number;
    walBytes: number;
    walBuffersFull: number;
    walWriteMs: number;
    walSyncMs: number;
    walWrite: number;
    walSync: number;
  };
  pgStatStatements: AgentPgStatStatementsEntry[];
  pgStatReplication: AgentPgStatReplicationEntry[];
  pgStatUserTables: Array<{
    schemaName: string;
    tableName: string;
    seqScan: number;
    idxScan: number;
    nTupIns: number;
    nTupUpd: number;
    nTupDel: number;
    nLiveTup: number;
    nDeadTup: number;
    lastVacuum: string | null;
    lastAutovacuum: string | null;
    lastAnalyze: string | null;
    lastAutoanalyze: string | null;
    vacuumCount: number;
    autovacuumCount: number;
    analyzeCount: number;
    autoanalyzeCount: number;
  }>;
  pgLocks: Array<{
    lockType: string;
    mode: string;
    count: number;
    waitingCount: number;
  }>;
  metrics: AgentMetricEntry[];
  timestamp: string;
}

export class IngestAgentMetricsCommand {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly workspaceId: string,
    public readonly payload: AgentMetricsPayload,
  ) {}
}
