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
  GetStreamsQuery,
  GetConsumersQuery,
  GetSummaryQuery,
  GetFleetStreamsQuery,
  GetFleetConsumersQuery,
} from '../../application/queries';
import { RegisterNatsJetstreamInstanceDto } from '../dto/NatsJetstreamControllerDto';
import { NatsJetstreamInstanceRepository } from '../../infrastructure/persistence/repositories/NatsJetstreamInstanceRepository';

@ApiTags('Queueing Monitoring - NATS JetStream')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('queueing-monitoring/nats-jetstream')
export class NatsJetstreamController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
    private readonly repo: NatsJetstreamInstanceRepository,
  ) {}

  // ---------------------------------------------------------------------------
  // Overview
  // ---------------------------------------------------------------------------

  @Get('overview')
  @ApiOperation({ summary: 'Get aggregated overview of all NATS JetStream instances' })
  @ApiResponse({ status: 200, description: 'Aggregated NATS JetStream overview' })
  @RequirePermissions('monitoring:nats-jetstream:read')
  async getOverview(@Request() req: any): Promise<any> {
    const organizationId = req.user?.organizationId;
    return this.queryBus.execute(new GetOverviewQuery(organizationId));
  }

  // ---------------------------------------------------------------------------
  // Instance Registration
  // ---------------------------------------------------------------------------

  @Post('instances')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Register a new NATS JetStream instance for monitoring' })
  @RequirePermissions('monitoring:nats-jetstream:write')
  @ApiResponse({ status: 201, description: 'Instance registered' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  async registerInstance(
    @Request() req: any,
    @Body() dto: RegisterNatsJetstreamInstanceDto,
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
      domain: dto.domain,
      maxMemory: dto.maxMemory,
      maxStorage: dto.maxStorage,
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
  @ApiOperation({ summary: 'Get time-series metrics for a NATS JetStream instance' })
  @RequirePermissions('monitoring:nats-jetstream:read')
  @ApiParam({ name: 'id', type: 'string', description: 'Instance UUID' })
  @ApiQuery({ name: 'metricNames', required: true, type: [String] })
  @ApiQuery({ name: 'from', required: false })
  @ApiQuery({ name: 'to', required: false })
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
  @RequirePermissions('monitoring:nats-jetstream:read')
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
  // Streams (JetStream specific)
  // ---------------------------------------------------------------------------

  @Get('instances/:id/streams')
  @ApiOperation({ summary: 'Get stream metrics for a NATS JetStream instance' })
  @RequirePermissions('monitoring:nats-jetstream:read')
  @ApiParam({ name: 'id', type: 'string', description: 'Instance UUID' })
  @ApiQuery({ name: 'from', required: false })
  @ApiQuery({ name: 'to', required: false })
  @ApiQuery({ name: 'step', required: false, type: Number })
  @ApiResponse({ status: 200, description: 'Stream metrics (counts, bytes, pending)' })
  async getStreams(
    @Request() req: any,
    @Param('id') id: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('step') step?: number,
  ): Promise<any> {
    const organizationId = req.user?.organizationId;
    const fromTs = from ? new Date(from) : new Date(Date.now() - 3600_000);
    const toTs = to ? new Date(to) : new Date();
    return this.queryBus.execute(
      new GetStreamsQuery(id, organizationId, fromTs, toTs, step),
    );
  }

  // ---------------------------------------------------------------------------
  // Consumers (JetStream specific)
  // ---------------------------------------------------------------------------

  @Get('instances/:id/consumers')
  @ApiOperation({ summary: 'Get consumer metrics for a NATS JetStream instance' })
  @RequirePermissions('monitoring:nats-jetstream:read')
  @ApiParam({ name: 'id', type: 'string', description: 'Instance UUID' })
  @ApiQuery({ name: 'from', required: false })
  @ApiQuery({ name: 'to', required: false })
  @ApiQuery({ name: 'step', required: false, type: Number })
  @ApiResponse({ status: 200, description: 'Consumer metrics (count, ack rates, api calls)' })
  async getConsumers(
    @Request() req: any,
    @Param('id') id: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('step') step?: number,
  ): Promise<any> {
    const organizationId = req.user?.organizationId;
    const fromTs = from ? new Date(from) : new Date(Date.now() - 3600_000);
    const toTs = to ? new Date(to) : new Date();
    return this.queryBus.execute(
      new GetConsumersQuery(id, organizationId, fromTs, toTs, step),
    );
  }

  // ---------------------------------------------------------------------------
  // Instance Listing & Detail
  // ---------------------------------------------------------------------------


  @Get(':id/summary')
  @ApiOperation({ summary: 'Org-wide fleet KPI summary from latest metrics' })
  @ApiResponse({ status: 200, description: 'Aggregated summary' })
  @RequirePermissions('monitoring:queue-nats-jetstream:read')
  async getSummary(@Request() req: any, @Param('id') _id?: string): Promise<any> {
    const organizationId = req.user?.organizationId;
    return this.queryBus.execute(new GetSummaryQuery(organizationId));
  }

  @Get(':id/streams')
  @ApiOperation({ summary: 'List :id/streams derived from per-entity metrics' })
  @ApiResponse({ status: 200, description: ':id/streams (empty until the agent emits per-entity metrics)' })
  @RequirePermissions('monitoring:queue-nats-jetstream:read')
  async listStreams(@Request() req: any, @Param('id') _id?: string): Promise<any> {
    const organizationId = req.user?.organizationId;
    const streams = await this.queryBus.execute(
      new GetFleetStreamsQuery(organizationId),
    );
    return { streams };
  }

  @Get(':id/consumers')
  @ApiOperation({ summary: 'List :id/consumers derived from per-entity metrics' })
  @ApiResponse({ status: 200, description: ':id/consumers (empty until the agent emits per-entity metrics)' })
  @RequirePermissions('monitoring:queue-nats-jetstream:read')
  async listConsumers(@Request() req: any, @Param('id') _id?: string): Promise<any> {
    const organizationId = req.user?.organizationId;
    const consumers = await this.queryBus.execute(
      new GetFleetConsumersQuery(organizationId),
    );
    return { consumers };
  }

  @Get(':id/events')
  @ApiOperation({ summary: 'List recent events for an instance' })
  @RequirePermissions('monitoring:queue-nats-jetstream:read')
  @ApiResponse({ status: 200, description: 'Instance events (empty until an event store exists)' })
  async getInstanceEvents(@Param('id') _id: string): Promise<any> {
    return { events: [] };
  }

  @Get()
  @ApiOperation({ summary: 'List all NATS JetStream instances' })
  @ApiResponse({ status: 200, description: 'List of NATS JetStream instances' })
  @RequirePermissions('monitoring:nats-jetstream:read')
  async listInstances(@Request() req: any): Promise<any> {
    const organizationId = req.user?.organizationId;
    const instances = await this.repo.findByOrgId(organizationId);
    return { instances: instances.map((i) => this.toResponseDto(i)) };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single NATS JetStream instance' })
  @RequirePermissions('monitoring:nats-jetstream:read')
  @ApiParam({ name: 'id', type: 'string', description: 'Instance UUID' })
  @ApiResponse({ status: 200, description: 'NATS JetStream instance detail' })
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
