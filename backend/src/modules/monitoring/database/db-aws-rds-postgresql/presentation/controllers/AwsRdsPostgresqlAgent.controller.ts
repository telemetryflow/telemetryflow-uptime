import { resolveOrganizationId } from "@/shared/utils/org-resolver";
import {
  Controller,
  Post,
  Param,
  Body,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { ApiTags, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import { ApiKeyGuard } from '@/modules/api-keys/guards/ApiKey.guard';
import { RequirePermissions } from '@/modules/auth/decorators/permissions.decorator';
import { IngestAgentMetricsCommand } from '../../application/commands/ingest-agent-metrics.command';
import { IngestAgentMetricsDto } from '../dto/ingest-agent-metrics.dto';
import { ApiKeyAuthenticatedRequest } from '@/modules/api-keys/guards/ApiKey.guard';

@ApiTags('DB Monitoring - AWS RDS PostgreSQL Agent Ingestion')
@Controller('db-monitoring/aws-rds-postgresql')
export class AwsRdsPostgresqlAgentController {
  constructor(
    private readonly commandBus: CommandBus,
  ) {}

  @Post('instances/:id/agent-metrics')
  @HttpCode(HttpStatus.ACCEPTED)
  @UseGuards(ApiKeyGuard)
  @RequirePermissions('monitoring:db-aws-rds-postgresql:write')
  @ApiOperation({ summary: 'Ingest agent metrics for a PostgreSQL instance', description: 'Push endpoint used by the TFO agent to submit pg_stat_* snapshots and custom metrics for a registered RDS PostgreSQL instance. Organization and workspace are resolved from the API key context.' })
  @ApiParam({ name: 'id', type: 'string', description: 'Instance UUID' })
  @ApiResponse({ status: 202, description: 'Metrics accepted for processing' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Invalid or missing API key' })
  async ingestAgentMetrics(
    @Param('id') id: string,
    @Body() dto: IngestAgentMetricsDto,
    @Req() req: ApiKeyAuthenticatedRequest,
  ) {
    // Extract org/workspace from API key context (req.apiKey, set by ApiKeyGuard).
    // Must be @Req() — a second @Body() would inject the parsed body, not the
    // request, so resolveOrganizationId(req) could never see req.apiKey and would
    // silently fall back to the default org (wrong org attribution on ingest).
    const organizationId = resolveOrganizationId(req);
    const workspaceId = req.apiKey?.workspaceId ?? '';

    const payload = {
      pgStatActivity: {
        totalConnections: dto.pgStatActivity.totalConnections,
        activeConnections: dto.pgStatActivity.activeConnections,
        idleConnections: dto.pgStatActivity.idleConnections,
        idleInTransaction: dto.pgStatActivity.idleInTransaction,
        maxConnections: dto.pgStatActivity.maxConnections,
        waitingConnections: dto.pgStatActivity.waitingConnections,
      },
      pgStatDatabase: dto.pgStatDatabase.map((db) => ({
        databaseName: db.databaseName,
        xactCommit: db.xactCommit,
        xactRollback: db.xactRollback,
        blksRead: db.blksRead,
        blksHit: db.blksHit,
        tupReturned: db.tupReturned,
        tupFetched: db.tupFetched,
        tupInserted: db.tupInserted,
        tupUpdated: db.tupUpdated,
        tupDeleted: db.tupDeleted,
        conflicts: db.conflicts,
        deadlocks: db.deadlocks,
        tempFiles: db.tempFiles,
        tempBytes: db.tempBytes,
      })),
      pgStatBgwriter: {
        checkpointsTimed: dto.pgStatBgwriter.checkpointsTimed,
        checkpointsReq: dto.pgStatBgwriter.checkpointsReq,
        checkpointWriteTimeMs: dto.pgStatBgwriter.checkpointWriteTimeMs,
        checkpointSyncTimeMs: dto.pgStatBgwriter.checkpointSyncTimeMs,
        buffersCheckpoint: dto.pgStatBgwriter.buffersCheckpoint,
        buffersClean: dto.pgStatBgwriter.buffersClean,
        buffersBackend: dto.pgStatBgwriter.buffersBackend,
        buffersAlloc: dto.pgStatBgwriter.buffersAlloc,
      },
      pgStatWal: {
        walRecords: dto.pgStatWal.walRecords,
        walFpi: dto.pgStatWal.walFpi,
        walBytes: dto.pgStatWal.walBytes,
        walBuffersFull: dto.pgStatWal.walBuffersFull,
        walWriteMs: dto.pgStatWal.walWriteMs,
        walSyncMs: dto.pgStatWal.walSyncMs,
        walWrite: dto.pgStatWal.walWrite,
        walSync: dto.pgStatWal.walSync,
      },
      pgStatStatements: dto.pgStatStatements.map((s) => ({
        queryId: s.queryId,
        queryText: s.queryText,
        databaseName: s.databaseName,
        user: s.user,
        calls: s.calls,
        totalExecTimeMs: s.totalExecTimeMs,
        meanExecTimeMs: s.meanExecTimeMs,
        rowsProcessed: s.rowsProcessed,
        sharedBlksHit: s.sharedBlksHit,
        sharedBlksRead: s.sharedBlksRead,
        tempBlksRead: s.tempBlksRead,
        tempBlksWritten: s.tempBlksWritten,
        blkReadTimeMs: s.blkReadTimeMs,
        blkWriteTimeMs: s.blkWriteTimeMs,
        walRecords: s.walRecords,
        walBytes: s.walBytes,
        deadlocks: s.deadlocks,
      })),
      pgStatReplication: dto.pgStatReplication.map((r) => ({
        applicationName: r.applicationName,
        clientAddr: r.clientAddr,
        state: r.state,
        sentLsn: r.sentLsn,
        writeLsn: r.writeLsn,
        flushLsn: r.flushLsn,
        replayLsn: r.replayLsn,
        writeLagMs: r.writeLagMs,
        flushLagMs: r.flushLagMs,
        replayLagMs: r.replayLagMs,
        slotName: r.slotName,
      })),
      pgStatUserTables: dto.pgStatUserTables.map((t) => ({
        schemaName: t.schemaName,
        tableName: t.tableName,
        seqScan: t.seqScan,
        idxScan: t.idxScan,
        nTupIns: t.nTupIns,
        nTupUpd: t.nTupUpd,
        nTupDel: t.nTupDel,
        nLiveTup: t.nLiveTup,
        nDeadTup: t.nDeadTup,
        lastVacuum: t.lastVacuum,
        lastAutovacuum: t.lastAutovacuum,
        lastAnalyze: t.lastAnalyze,
        lastAutoanalyze: t.lastAutoanalyze,
        vacuumCount: t.vacuumCount,
        autovacuumCount: t.autovacuumCount,
        analyzeCount: t.analyzeCount,
        autoanalyzeCount: t.autoanalyzeCount,
      })),
      pgLocks: dto.pgLocks.map((l) => ({
        lockType: l.lockType,
        mode: l.mode,
        count: l.count,
        waitingCount: l.waitingCount,
      })),
      metrics: dto.metrics.map((m) => ({
        metricName: m.metricName,
        value: m.value,
        unit: m.unit,
        dimensions: m.dimensions ?? {},
        timestamp: m.timestamp,
      })),
      timestamp: dto.timestamp,
    };

    return this.commandBus.execute(
      new IngestAgentMetricsCommand(
        id,
        organizationId,
        workspaceId,
        payload,
      ),
    );
  }
}
