import { requireOrgId } from "@/shared/utils/org-resolver";
import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  HttpCode,
  HttpStatus,
  Inject,
  Logger,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery, ApiParam } from '@nestjs/swagger';
import { createHash } from 'crypto';
import { JwtAuthGuard } from '@/modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/modules/auth/guards/permissions.guard';
import { RequirePermissions } from '@/modules/auth/decorators/permissions.decorator';
import { CurrentUser } from '@/modules/auth/presentation/decorators/current-user.decorator';
import { AuthenticatedUser } from '@/modules/auth/interfaces/jwt-payload.interface';
import {
  IExemplarsRepository,
  Exemplar,
  EXEMPLARS_REPOSITORY,
} from '../../domain/repositories';
import { TelemetryGraphService } from '../../../shared/services/TelemetryGraph.service';
import { TELEMETRYFLOW_SOFT_LIMIT, TELEMETRYFLOW_HARD_LIMIT } from '@/shared/constants/telemetry-limits';

/** Generate a deterministic ID from exemplar fields */
function exemplarId(e: any): string {
  const raw = `${e.traceId || e.trace_id || ''}:${e.spanId || e.span_id || ''}:${e.metricName || e.metric_name || ''}:${e.timestamp}`;
  return createHash('sha256').update(raw).digest('hex').slice(0, 24);
}

/** Convert exemplar row to frontend-friendly format (numeric timestamp + id) */
function toFrontend(e: any): Record<string, any> {
  // ClickHouse returns DateTime64 as a space-separated UTC string
  // ("2026-09-19 23:16:15.544") with NO timezone. `new Date(<that>)` parses a
  // non-ISO string as LOCAL time, so on a non-UTC backend container (e.g. TZ
  // Asia/Jakarta, UTC+7) every timestamp is shifted −7h — pushing exemplars
  // outside the chart's time-axis window so the scatter renders blank. Normalize
  // to ISO-UTC (swap space→T, append Z) before parsing so the epoch ms is correct
  // regardless of container TZ.
  const ts = e.timestamp instanceof Date
    ? e.timestamp.getTime()
    : typeof e.timestamp === 'string'
      ? new Date(
          e.timestamp.replace(' ', 'T') +
            (e.timestamp.includes('Z') || e.timestamp.includes('+') ? '' : 'Z'),
        ).getTime()
      : Number(e.timestamp);
  return {
    id: exemplarId(e),
    timestamp: ts,
    metricName: e.metricName || e.metric_name || '',
    value: Number(e.value) || 0,
    traceId: e.traceId || e.trace_id || '',
    spanId: e.spanId || e.span_id || '',
    labels: e.labels || {},
    serviceName: e.serviceName || e.service_name || '',
  };
}

@ApiTags('telemetry/exemplars')
@ApiBearerAuth('JWT')
@Controller('telemetry/exemplars')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class ExemplarsController {
  private readonly logger = new Logger(ExemplarsController.name);

  constructor(
    @Inject(EXEMPLARS_REPOSITORY)
    private readonly exemplarsRepo: IExemplarsRepository,
    private readonly telemetryGraph: TelemetryGraphService,
  ) {}

  private getOrgId(user: AuthenticatedUser): string {
    return requireOrgId(user);
  }

  @Post()
  @RequirePermissions('telemetry:exemplars:write')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Ingest exemplars' })
  @ApiResponse({ status: 200, description: 'Exemplars ingested successfully' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async ingest(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: { exemplars: any[] },
  ) {
    try {
      const orgId = this.getOrgId(user);
      const exemplars: Exemplar[] = (dto.exemplars || []).map((e: any) => ({
        timestamp: new Date(e.timestamp || Date.now()),
        metricName: e.metricName || e.metric_name || '',
        value: Number(e.value) || 0,
        traceId: e.traceId || e.trace_id || '',
        spanId: e.spanId || e.span_id || '',
        labels: e.labels || {},
        filteredLabels: e.filteredLabels || e.filtered_labels || {},
        serviceName: e.serviceName || e.service_name || '',
        organizationId: orgId,
        workspaceId: e.workspaceId || e.workspace_id,
        tenantId: e.tenantId || e.tenant_id,
      }));

      await this.exemplarsRepo.ingest(exemplars);

      return { status: 'success', data: { received: exemplars.length } };
    } catch (err) {
      this.logger.error(`Ingest failed: ${err}`);
      return { status: 'error', data: { received: 0 }, error: String(err) };
    }
  }

  /**
   * POST /telemetry/exemplars/query
   * Frontend-friendly query endpoint that accepts JSON body with { start, end, metricName?, traceId?, limit? }
   * Returns flat array of exemplars with `id` and numeric `timestamp`.
   */
  @Post('query')
  @RequirePermissions('telemetry:exemplars:read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Query exemplars (POST)' })
  @ApiResponse({ status: 200, description: 'Exemplars list' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async queryPost(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: { metricName?: string; traceId?: string; serviceName?: string; start?: number; end?: number; limit?: number },
  ) {
    try {
      const orgId = this.getOrgId(user);
      const now = new Date();
      const result = await this.exemplarsRepo.query(
        {
          organizationId: orgId,
          metricName: dto.metricName || undefined,
          traceId: dto.traceId || undefined,
          serviceName: dto.serviceName || undefined,
          from: dto.start ? new Date(dto.start) : new Date(now.getTime() - 3600000),
          to: dto.end ? new Date(dto.end) : now,
        },
        Math.min(dto.limit ?? TELEMETRYFLOW_SOFT_LIMIT, TELEMETRYFLOW_HARD_LIMIT),
      );

      return {
        status: 'success',
        data: (result.exemplars || []).map(toFrontend),
      };
    } catch (err) {
      this.logger.error(`Query (POST) failed: ${err}`);
      return { status: 'success', data: [] };
    }
  }

  @Get()
  @RequirePermissions('telemetry:exemplars:read')
  @ApiOperation({ summary: 'Query exemplars' })
  @ApiResponse({ status: 200, description: 'Exemplars list' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiQuery({ name: 'metricName', required: false, type: String })
  @ApiQuery({ name: 'serviceName', required: false, type: String })
  @ApiQuery({ name: 'from', required: true, type: String })
  @ApiQuery({ name: 'to', required: true, type: String })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async query(
    @CurrentUser() user: AuthenticatedUser,
    @Query('metricName') metricName?: string,
    @Query('serviceName') serviceName?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('limit') limit?: string,
  ) {
    try {
      const orgId = this.getOrgId(user);
      const now = new Date();
      const result = await this.exemplarsRepo.query(
        {
          organizationId: orgId,
          metricName: metricName || undefined,
          serviceName: serviceName || undefined,
          from: from ? new Date(Number(from) || from) : new Date(now.getTime() - 3600000),
          to: to ? new Date(Number(to) || to) : now,
        },
        Math.min(limit ? Number(limit) : TELEMETRYFLOW_SOFT_LIMIT, TELEMETRYFLOW_HARD_LIMIT),
      );

      return { status: 'success', data: (result.exemplars || []).map(toFrontend) };
    } catch (err) {
      this.logger.error(`Query failed: ${err}`);
      return { status: 'success', data: [] };
    }
  }

  @Get('graph')
  @RequirePermissions('telemetry:exemplars:read')
  @ApiOperation({ summary: 'Get exemplars time-series for graph rendering (MV-backed)' })
  @ApiResponse({ status: 200, description: 'Exemplars time-series data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiQuery({ name: 'from', required: false, type: String })
  @ApiQuery({ name: 'to', required: false, type: String })
  @ApiQuery({ name: 'step', required: false, type: Number })
  @ApiQuery({ name: 'metricName', required: false, type: String })
  @ApiQuery({ name: 'serviceName', required: false, type: String })
  @ApiQuery({ name: 'groupBy', required: false, type: String })
  @ApiQuery({ name: 'aggregation', required: false, type: String })
  async getGraph(
    @CurrentUser() user: AuthenticatedUser,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('step') step?: string,
    @Query('metricName') metricName?: string,
    @Query('serviceName') serviceName?: string,
    @Query('groupBy') groupBy?: string,
    @Query('aggregation') aggregation?: string,
  ) {
    try {
      const data = await this.telemetryGraph.queryExemplarsSeries({
        organizationId: this.getOrgId(user),
        startMs: from ? Number(from) : undefined,
        endMs: to ? Number(to) : undefined,
        stepSeconds: step ? Number(step) : undefined,
        metricName: metricName || undefined,
        serviceName: serviceName || undefined,
        groupBy: groupBy || undefined,
        aggregation: aggregation as any,
      });
      return { status: 'success', data };
    } catch (err) {
      this.logger.error(`GetGraph failed: ${err}`);
      return { status: 'success', data: { series: [], value: null } };
    }
  }

  @Get('stats')
  @RequirePermissions('telemetry:exemplars:read')
  @ApiOperation({ summary: 'Get exemplar overview statistics (MV-backed)' })
  @ApiResponse({ status: 200, description: 'Exemplar statistics' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiQuery({ name: 'from', required: false, type: String })
  @ApiQuery({ name: 'to', required: false, type: String })
  async getStats(
    @CurrentUser() user: AuthenticatedUser,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    try {
      const data = await this.telemetryGraph.queryExemplarsStats({
        organizationId: this.getOrgId(user),
        startMs: from ? Number(from) : undefined,
        endMs: to ? Number(to) : undefined,
      });
      return { status: 'success', data };
    } catch (err) {
      this.logger.error(`GetStats failed: ${err}`);
      return { status: 'success', data: { totalCount: 0, distinctMetrics: 0, distinctServices: 0 } };
    }
  }

  @Get('metrics/:metricName')
  @RequirePermissions('telemetry:exemplars:read')
  @ApiOperation({ summary: 'Get exemplars for a specific metric' })
  @ApiResponse({ status: 200, description: 'Exemplars for metric' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiParam({ name: 'metricName', description: 'Metric name' })
  @ApiQuery({ name: 'from', required: true, type: String })
  @ApiQuery({ name: 'to', required: true, type: String })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async getForMetric(
    @CurrentUser() user: AuthenticatedUser,
    @Param('metricName') metricName: string,
    @Query('from') from: string,
    @Query('to') to: string,
    @Query('limit') limit?: string,
  ) {
    try {
      const orgId = this.getOrgId(user);
      const exemplars = await this.exemplarsRepo.getForMetric(
        metricName,
        orgId,
        new Date(Number(from) || from),
        new Date(Number(to) || to),
        Math.min(limit ? Number(limit) : TELEMETRYFLOW_SOFT_LIMIT, TELEMETRYFLOW_HARD_LIMIT),
      );

      return { status: 'success', data: (exemplars || []).map(toFrontend) };
    } catch (err) {
      this.logger.error(`GetForMetric failed: ${err}`);
      return { status: 'success', data: [] };
    }
  }

  @Get('traces/:traceId')
  @RequirePermissions('telemetry:exemplars:read')
  @ApiOperation({ summary: 'Get exemplars linked to a trace' })
  @ApiResponse({ status: 200, description: 'Exemplars for trace' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiParam({ name: 'traceId', description: 'Trace ID' })
  async getForTrace(
    @CurrentUser() user: AuthenticatedUser,
    @Param('traceId') traceId: string,
  ) {
    try {
      const orgId = this.getOrgId(user);
      const exemplars = await this.exemplarsRepo.getForTrace(traceId, orgId);

      return { status: 'success', data: (exemplars || []).map(toFrontend) };
    } catch (err) {
      this.logger.error(`GetForTrace failed: ${err}`);
      return { status: 'success', data: [] };
    }
  }
}
