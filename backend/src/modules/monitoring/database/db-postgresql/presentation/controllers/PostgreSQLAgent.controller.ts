import {
  Controller,
  Post,
  Param,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
  Request,
} from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { ApiKeyGuard, ApiKeyAuthenticatedRequest } from '@/modules/api-keys/guards/ApiKey.guard';
import { SyncMetricsCommand } from '../../application/commands/SyncMetrics.command';
import { AgentSyncDto } from '../dto/agent-sync.dto';
import {
  PostgreSQLMetric,
  PostgreSQLQueryStat,
  PostgreSQLTableStat,
} from '../../shared/types';

@ApiTags('DB Monitoring - PostgreSQL Agent Ingestion')
@Controller('db-monitoring/postgresql')
export class PostgreSQLAgentController {
  constructor(private readonly commandBus: CommandBus) {}

  @Post('instances/:id/agent-sync')
  @HttpCode(HttpStatus.ACCEPTED)
  @UseGuards(ApiKeyGuard)
  @ApiOperation({ summary: 'Ingest agent metrics, query stats, and table stats for a PostgreSQL instance' })
  async agentSync(
    @Param('id') instanceId: string,
    @Body() dto: AgentSyncDto,
    @Request() req: ApiKeyAuthenticatedRequest,
  ) {
    const organizationId = req.apiKey?.organizationId ?? '';
    const workspaceId = req.apiKey?.workspaceId ?? '';
    const tenantId = (req.apiKey as any)?.tenantId ?? '';
    const now = dto.timestamp ? new Date(dto.timestamp) : new Date();

    const pgMetrics: PostgreSQLMetric[] = (dto.metrics ?? []).map((m) => ({
      timestamp: m.timestamp ? new Date(m.timestamp) : now,
      instanceId,
      instanceHost: m.instanceHost || 'unknown',
      dbname: m.dbname || 'unknown',
      metricName: m.metricName,
      value: m.value,
      labels: m.labels ?? {},
      organizationId,
      workspaceId,
      tenantId,
    }));

    const queries: PostgreSQLQueryStat[] = (dto.queries ?? []).map((q) => ({
      timestamp: now,
      instanceId,
      dbname: q.dbname || 'unknown',
      queryid: q.queryid,
      fingerprint: q.fingerprint || '',
      queryText: q.queryText,
      usename: q.usename || 'unknown',
      calls: q.calls,
      totalExecTimeMs: q.totalExecTimeMs,
      minExecTimeMs: q.minExecTimeMs ?? 0,
      maxExecTimeMs: q.maxExecTimeMs ?? 0,
      meanExecTimeMs: q.meanExecTimeMs,
      stddevExecTimeMs: q.stddevExecTimeMs ?? 0,
      rows: q.rows,
      sharedBlksHit: q.sharedBlksHit ?? 0,
      sharedBlksRead: q.sharedBlksRead ?? 0,
      sharedBlksDirtied: q.sharedBlksDirtied ?? 0,
      sharedBlksWritten: q.sharedBlksWritten ?? 0,
      localBlksHit: q.localBlksHit ?? 0,
      localBlksRead: q.localBlksRead ?? 0,
      tempBlksRead: q.tempBlksRead ?? 0,
      tempBlksWritten: q.tempBlksWritten ?? 0,
      blkReadTimeMs: q.blkReadTimeMs ?? 0,
      blkWriteTimeMs: q.blkWriteTimeMs ?? 0,
      walRecords: q.walRecords ?? 0,
      walFpi: q.walFpi ?? 0,
      walBytes: q.walBytes ?? 0,
      organizationId,
      workspaceId,
      tenantId,
    }));

    const tableStats: PostgreSQLTableStat[] = (dto.tableStats ?? []).map((t) => ({
      timestamp: now,
      instanceId,
      dbname: t.dbname || 'unknown',
      schemaname: t.schemaname,
      tablename: t.tablename,
      seqScan: t.seqScan,
      seqTupRead: t.seqTupRead ?? 0,
      idxScan: t.idxScan,
      idxTupFetch: t.idxTupFetch ?? 0,
      nTupIns: t.nTupIns,
      nTupUpd: t.nTupUpd,
      nTupDel: t.nTupDel,
      nTupHotUpd: t.nTupHotUpd ?? 0,
      nLiveTup: t.nLiveTup,
      nDeadTup: t.nDeadTup,
      tableSizeBytes: t.tableSizeBytes ?? 0,
      totalSizeBytes: t.totalSizeBytes ?? 0,
      bloatPct: t.bloatPct ?? 0,
      bloatBytes: t.bloatBytes ?? 0,
      lastVacuum: t.lastVacuum ? new Date(t.lastVacuum) : null,
      lastAutovacuum: t.lastAutovacuum ? new Date(t.lastAutovacuum) : null,
      lastAnalyze: t.lastAnalyze ? new Date(t.lastAnalyze) : null,
      lastAutoanalyze: t.lastAutoanalyze ? new Date(t.lastAutoanalyze) : null,
      organizationId,
      workspaceId,
      tenantId,
    }));

    await this.commandBus.execute(
      new SyncMetricsCommand(instanceId, pgMetrics, queries, tableStats),
    );

    return {
      accepted: true,
      metrics: pgMetrics.length,
      queries: queries.length,
      tableStats: tableStats.length,
    };
  }
}
