import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { JwtAuthGuard } from '@/modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/modules/auth/guards/permissions.guard';
import { RequirePermissions } from '@/modules/auth/decorators/permissions.decorator';

import { RegisterInstanceCommand } from '../../application/commands';
import {
  GetInstanceMetricsQuery,
  GetOverviewQuery,
  GetSummaryQuery,
  GetSubjectsQuery,
} from '../../application/queries';
import { RegisterNatsCoreInstanceDto } from '../dto/NatsCoreControllerDto';
import { NatsCoreInstanceRepository } from '../../infrastructure/persistence/repositories/NatsCoreInstanceRepository';

@ApiTags('Queueing Monitoring - NATS Core')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('queueing-monitoring/nats-core')
export class NatsCoreController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
    private readonly repo: NatsCoreInstanceRepository,
  ) {}

  // ---------------------------------------------------------------------------
  // Overview
  // ---------------------------------------------------------------------------

  @Get('overview')
  @ApiOperation({ summary: 'Get aggregated overview of all NATS Core instances' })
  @ApiResponse({ status: 200, description: 'Aggregated NATS Core overview' })
  @RequirePermissions('monitoring:nats-core:read')
  async getOverview(@Request() req: any): Promise<any> {
    const organizationId = req.user?.organizationId;
    return this.queryBus.execute(new GetOverviewQuery(organizationId));
  }

  // ---------------------------------------------------------------------------
  // Instance Registration
  // ---------------------------------------------------------------------------

  @Post('instances')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Register a new NATS Core instance for monitoring' })
  @RequirePermissions('monitoring:nats-core:write')
  @ApiResponse({ status: 201, description: 'Instance registered' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  async registerInstance(
    @Request() req: any,
    @Body() dto: RegisterNatsCoreInstanceDto,
  ): Promise<any> {
    const organizationId = req.user?.organizationId;
    const connectionConfig = {
      host: dto.host,
      port: dto.port,
      monitorPort: dto.monitorPort,
      username: dto.username,
      password: dto.password,
      tlsEnabled: dto.tlsEnabled ?? false,
      clusterSize: dto.clusterSize ?? 1,
      jetstreamEnabled: dto.jetstreamEnabled ?? false,
    };

    const instance = await this.commandBus.execute(
      new RegisterInstanceCommand(
        dto.name,
        connectionConfig,
        organizationId,
        req.user?.workspaceId,
        req.user?.tenantId,
        dto.metadata,
      ),
    );

    return this.toResponseDto(instance);
  }

  // ---------------------------------------------------------------------------
  // Metrics
  // ---------------------------------------------------------------------------

  @Get('instances/:id/metrics')
  @ApiOperation({ summary: 'Get time-series metrics for a NATS Core instance' })
  @RequirePermissions('monitoring:nats-core:read')
  @ApiParam({ name: 'id', type: 'string', description: 'Instance UUID' })
  @ApiQuery({ name: 'metricNames', required: true, type: [String] })
  @ApiQuery({ name: 'from', required: false, description: 'Start time (ISO 8601)' })
  @ApiQuery({ name: 'to', required: false, description: 'End time (ISO 8601)' })
  @ApiQuery({ name: 'step', required: false, type: Number })
  @ApiQuery({ name: 'timezone', required: false })
  @ApiResponse({ status: 200, description: 'Time-series metric data' })
  async getInstanceMetrics(
    @Request() req: any,
    @Param('id') id: string,
    @Query('metricNames') metricNames?: string | string[],
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('step') step?: number,
    @Query('timezone') timezone?: string,
  ): Promise<any> {
    const organizationId = req.user?.organizationId;
    const names = Array.isArray(metricNames)
      ? metricNames
      : metricNames
        ? metricNames.split(',')
        : [];
    const fromTs = from ? new Date(from) : new Date(Date.now() - 3600_000);
    const toTs = to ? new Date(to) : new Date();
    return this.queryBus.execute(
      new GetInstanceMetricsQuery(id, organizationId, names, fromTs, toTs, step, timezone),
    );
  }

  @Get(':id/metrics')
  @ApiOperation({ summary: 'Get time-series metrics (alias)' })
  @RequirePermissions('monitoring:nats-core:read')
  @ApiParam({ name: 'id', type: 'string', description: 'Instance UUID' })
  @ApiQuery({ name: 'metricNames', required: true, type: [String] })
  @ApiQuery({ name: 'from', required: false })
  @ApiQuery({ name: 'to', required: false })
  @ApiQuery({ name: 'step', required: false, type: Number })
  @ApiQuery({ name: 'timezone', required: false })
  @ApiResponse({ status: 200, description: 'Time-series metric data' })
  async getInstanceMetricsAlias(
    @Request() req: any,
    @Param('id') id: string,
    @Query('metricNames') metricNames?: string | string[],
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('step') step?: number,
    @Query('timezone') timezone?: string,
  ): Promise<any> {
    return this.getInstanceMetrics(req, id, metricNames, from, to, step, timezone);
  }

  // ---------------------------------------------------------------------------
  // Connections endpoint (NATS Core specific)
  // ---------------------------------------------------------------------------

  @Get('instances/:id/connections')
  @ApiOperation({ summary: 'Get active connection count summary for a NATS Core instance' })
  @RequirePermissions('monitoring:nats-core:read')
  @ApiParam({ name: 'id', type: 'string', description: 'Instance UUID' })
  @ApiResponse({ status: 200, description: 'Connection metrics snapshot' })
  async getConnections(
    @Request() req: any,
    @Param('id') id: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ): Promise<any> {
    const organizationId = req.user?.organizationId;
    const fromTs = from ? new Date(from) : new Date(Date.now() - 3600_000);
    const toTs = to ? new Date(to) : new Date();
    return this.queryBus.execute(
      new GetInstanceMetricsQuery(
        id,
        organizationId,
        ['db.nats.connections', 'db.nats.total_connections', 'db.nats.routes'],
        fromTs,
        toTs,
      ),
    );
  }

  // ---------------------------------------------------------------------------
  // Subjects endpoint (NATS Core specific)
  // ---------------------------------------------------------------------------

  @Get('instances/:id/subjects')
  @ApiOperation({ summary: 'Get subscription and message-rate metrics for a NATS Core instance' })
  @RequirePermissions('monitoring:nats-core:read')
  @ApiParam({ name: 'id', type: 'string', description: 'Instance UUID' })
  @ApiResponse({ status: 200, description: 'Subject metrics snapshot' })
  async getSubjects(
    @Request() req: any,
    @Param('id') id: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ): Promise<any> {
    const organizationId = req.user?.organizationId;
    const fromTs = from ? new Date(from) : new Date(Date.now() - 3600_000);
    const toTs = to ? new Date(to) : new Date();
    return this.queryBus.execute(
      new GetInstanceMetricsQuery(
        id,
        organizationId,
        [
          'db.nats.subscriptions',
          'db.nats.msgs_in_per_sec',
          'db.nats.bytes_in_per_sec',
          'db.nats.bytes_out_per_sec',
          'db.nats.slow_consumers',
        ],
        fromTs,
        toTs,
      ),
    );
  }

  // ---------------------------------------------------------------------------
  // Instance Listing & Detail
  // ---------------------------------------------------------------------------


  @Get('summary')
  @ApiOperation({ summary: 'Org-wide fleet KPI summary from latest metrics' })
  @ApiResponse({ status: 200, description: 'Aggregated summary' })
  @RequirePermissions('monitoring:queue-nats-core:read')
  async getSummary(@Request() req: any, @Param('id') _id?: string): Promise<any> {
    const organizationId = req.user?.organizationId;
    return this.queryBus.execute(new GetSummaryQuery(organizationId));
  }

  @Get('subjects')
  @ApiOperation({ summary: 'List subjects derived from per-entity metrics' })
  @ApiResponse({ status: 200, description: 'subjects (empty until the agent emits per-entity metrics)' })
  @RequirePermissions('monitoring:queue-nats-core:read')
  async listSubjects(@Request() req: any, @Param('id') _id?: string): Promise<any> {
    const organizationId = req.user?.organizationId;
    const subjects = await this.queryBus.execute(
      new GetSubjectsQuery(organizationId),
    );
    return { subjects };
  }

  @Get(':id/events')
  @ApiOperation({ summary: 'List recent events for an instance' })
  @RequirePermissions('monitoring:queue-nats-core:read')
  @ApiResponse({ status: 200, description: 'Instance events (empty until an event store exists)' })
  async getInstanceEvents(@Param('id') _id: string): Promise<any> {
    return { events: [] };
  }

  @Get()
  @ApiOperation({ summary: 'List all NATS Core instances' })
  @ApiResponse({ status: 200, description: 'List of NATS Core instances' })
  @RequirePermissions('monitoring:nats-core:read')
  async listInstances(@Request() req: any): Promise<any> {
    const organizationId = req.user?.organizationId;
    const instances = await this.repo.findByOrgId(organizationId);
    return { instances: instances.map((i) => this.toResponseDto(i)) };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single NATS Core instance' })
  @RequirePermissions('monitoring:nats-core:read')
  @ApiParam({ name: 'id', type: 'string', description: 'Instance UUID' })
  @ApiResponse({ status: 200, description: 'NATS Core instance detail' })
  @ApiResponse({ status: 404, description: 'Instance not found' })
  async getInstance(@Request() req: any, @Param('id') id: string): Promise<any> {
    const organizationId = req.user?.organizationId;
    const instance = await this.repo.findById(id, organizationId);
    if (!instance) throw new NotFoundException(`Instance ${id} not found`);
    return { instance: this.toResponseDto(instance) };
  }

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------

  private toResponseDto(instance: any): any {
    if (!instance) return instance;
    const cfg = instance.connectionConfig ?? {};
    const safeConfig: Record<string, unknown> = { ...cfg };
    if (safeConfig.password !== undefined) {
      safeConfig.password = safeConfig.password ? '********' : undefined;
    }
    return {
      id: instance.id?.toString?.() ?? instance.id,
      name: instance.name,
      type: instance.type,
      host: instance.host,
      port: instance.port,
      status: instance.status,
      connectionConfig: safeConfig,
      lastSeenAt: instance.lastSeenAt,
      createdAt: instance.createdAt,
      updatedAt: instance.updatedAt,
    };
  }
}
