import {
  IsString,
  IsNumber,
  IsOptional,
  IsArray,
  ValidateNested,
  IsObject,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

class PgStatActivityDto {
  @IsNumber() totalConnections: number;
  @IsNumber() activeConnections: number;
  @IsNumber() idleConnections: number;
  @IsNumber() idleInTransaction: number;
  @IsNumber() maxConnections: number;
  @IsNumber() waitingConnections: number;
}

class PgStatDatabaseEntryDto {
  @IsString() databaseName: string;
  @IsNumber() xactCommit: number;
  @IsNumber() xactRollback: number;
  @IsNumber() blksRead: number;
  @IsNumber() blksHit: number;
  @IsNumber() tupReturned: number;
  @IsNumber() tupFetched: number;
  @IsNumber() tupInserted: number;
  @IsNumber() tupUpdated: number;
  @IsNumber() tupDeleted: number;
  @IsNumber() conflicts: number;
  @IsNumber() deadlocks: number;
  @IsNumber() tempFiles: number;
  @IsNumber() tempBytes: number;
}

class PgStatBgwriterDto {
  @IsNumber() checkpointsTimed: number;
  @IsNumber() checkpointsReq: number;
  @IsNumber() checkpointWriteTimeMs: number;
  @IsNumber() checkpointSyncTimeMs: number;
  @IsNumber() buffersCheckpoint: number;
  @IsNumber() buffersClean: number;
  @IsNumber() buffersBackend: number;
  @IsNumber() buffersAlloc: number;
}

class PgStatWalDto {
  @IsNumber() walRecords: number;
  @IsNumber() walFpi: number;
  @IsNumber() walBytes: number;
  @IsNumber() walBuffersFull: number;
  @IsNumber() walWriteMs: number;
  @IsNumber() walSyncMs: number;
  @IsNumber() walWrite: number;
  @IsNumber() walSync: number;
}

class PgStatStatementsEntryDto {
  @IsString() queryId: string;
  @IsString() queryText: string;
  @IsString() databaseName: string;
  @IsString() user: string;
  @IsNumber() calls: number;
  @IsNumber() totalExecTimeMs: number;
  @IsNumber() meanExecTimeMs: number;
  @IsNumber() rowsProcessed: number;
  @IsNumber() sharedBlksHit: number;
  @IsNumber() sharedBlksRead: number;
  @IsNumber() tempBlksRead: number;
  @IsNumber() tempBlksWritten: number;
  @IsNumber() blkReadTimeMs: number;
  @IsNumber() blkWriteTimeMs: number;
  @IsNumber() walRecords: number;
  @IsNumber() walBytes: number;
  @IsNumber() deadlocks: number;
}

class PgStatReplicationEntryDto {
  @IsString() applicationName: string;
  @IsString() clientAddr: string;
  @IsString() state: string;
  @IsString() sentLsn: string;
  @IsString() writeLsn: string;
  @IsString() flushLsn: string;
  @IsString() replayLsn: string;
  @IsNumber() writeLagMs: number;
  @IsNumber() flushLagMs: number;
  @IsNumber() replayLagMs: number;
  @IsString() @IsOptional() slotName?: string;
}

class PgStatUserTableEntryDto {
  @IsString() schemaName: string;
  @IsString() tableName: string;
  @IsNumber() seqScan: number;
  @IsNumber() idxScan: number;
  @IsNumber() nTupIns: number;
  @IsNumber() nTupUpd: number;
  @IsNumber() nTupDel: number;
  @IsNumber() nLiveTup: number;
  @IsNumber() nDeadTup: number;
  @IsString() @IsOptional() lastVacuum: string | null;
  @IsString() @IsOptional() lastAutovacuum: string | null;
  @IsString() @IsOptional() lastAnalyze: string | null;
  @IsString() @IsOptional() lastAutoanalyze: string | null;
  @IsNumber() vacuumCount: number;
  @IsNumber() autovacuumCount: number;
  @IsNumber() analyzeCount: number;
  @IsNumber() autoanalyzeCount: number;
}

class PgLockEntryDto {
  @IsString() lockType: string;
  @IsString() mode: string;
  @IsNumber() count: number;
  @IsNumber() waitingCount: number;
}

class AgentMetricEntryDto {
  @IsString() metricName: string;
  @IsNumber() value: number;
  @IsString() unit: string;
  @IsObject() @IsOptional() dimensions?: Record<string, string>;
  @IsString() @IsOptional() timestamp?: string;
}

export class IngestAgentMetricsDto {
  @ValidateNested()
  @Type(() => PgStatActivityDto)
  pgStatActivity: PgStatActivityDto;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PgStatDatabaseEntryDto)
  pgStatDatabase: PgStatDatabaseEntryDto[];

  @ValidateNested()
  @Type(() => PgStatBgwriterDto)
  pgStatBgwriter: PgStatBgwriterDto;

  @ValidateNested()
  @Type(() => PgStatWalDto)
  pgStatWal: PgStatWalDto;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PgStatStatementsEntryDto)
  pgStatStatements: PgStatStatementsEntryDto[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PgStatReplicationEntryDto)
  pgStatReplication: PgStatReplicationEntryDto[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PgStatUserTableEntryDto)
  pgStatUserTables: PgStatUserTableEntryDto[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PgLockEntryDto)
  pgLocks: PgLockEntryDto[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AgentMetricEntryDto)
  metrics: AgentMetricEntryDto[];

  @IsString()
  timestamp: string;
}
