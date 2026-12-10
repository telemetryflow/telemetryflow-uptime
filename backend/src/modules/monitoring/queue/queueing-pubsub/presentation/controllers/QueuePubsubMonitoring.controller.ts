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

// Commands & Queries
import { RegisterInstanceCommand } from '../../application/commands';
import {
  GetInstanceMetricsQuery,
  GetOverviewQuery,
  GetSummaryQuery,
  GetSubscriptionsQuery,
} from '../../application/queries';

// Presentation DTOs
import { RegisterQueuePubsubInstanceDto } from '../dto/QueuePubsubControllerDto';

// Infrastructure - direct repository access for list/detail queries
import { QueuePubsubInstanceRepository } from '../../infrastructure/persistence/repositories/QueuePubsubInstanceRepository';

@ApiTags('Queueing Monitoring - Pub/Sub')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('queueing-monitoring/pub-sub')
export class QueuePubsubMonitoringController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
    private readonly repo: QueuePubsubInstanceRepository,
  ) {}

  // ---------------------------------------------------------------------------
  // Overview / Summary
  // ---------------------------------------------------------------------------

  @Get('overview')
  @ApiOperation({ summary: 'Get an aggregated overview of all Pub/Sub instances' })
  @ApiResponse({ status: 200, description: 'Aggregated Pub/Sub overview' })
  @RequirePermissions('monitoring:queue-pubsub:read')
  async getOverview(@Request() req: any): Promise<any> {
    const organizationId = req.user?.organizationId;
    return this.queryBus.execute(new GetOverviewQuery(organizationId));
  }

  @Get('summary')
  @ApiOperation({ summary: 'Org-wide Pub/Sub fleet KPI summary from latest metrics' })
  @ApiResponse({ status: 200, description: 'Aggregated Pub/Sub summary' })
  @RequirePermissions('monitoring:queue-pubsub:read')
  async getSummary(@Request() req: any): Promise<any> {
    const organizationId = req.user?.organizationId;
    return this.queryBus.execute(new GetSummaryQuery(organizationId));
  }

  // ---------------------------------------------------------------------------
  // Subscriptions
  // ---------------------------------------------------------------------------

  @Get('subscriptions')
  @ApiOperation({ summary: 'List Pub/Sub subscriptions derived from per-subscription metrics' })
  @ApiResponse({ status: 200, description: 'Pub/Sub subscriptions (empty until the agent emits per-subscription metrics)' })
  @RequirePermissions('monitoring:queue-pubsub:read')
  async getSubscriptions(@Request() req: any): Promise<any> {
    const organizationId = req.user?.organizationId;
    const subscriptions = await this.queryBus.execute(
      new GetSubscriptionsQuery(organizationId),
    );
    return { subscriptions };
  }

  // ---------------------------------------------------------------------------
  // Instance Registration
  // ---------------------------------------------------------------------------

  @Post('instances')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Register a new Pub/Sub queueing instance for monitoring' })
  @RequirePermissions('monitoring:queue-pubsub:write')
  @ApiResponse({ status: 201, description: 'Instance registered' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  async registerInstance(
    @Request() req: any,
    @Body() dto: RegisterQueuePubsubInstanceDto,
  ): Promise<any> {
    const organizationId = req.user?.organizationId;
    const connectionConfig = {
      host: dto.host,
      port: dto.port,
      username: dto.username,
      password: dto.password,
      tlsEnabled: dto.tlsEnabled ?? false,
      projectId: dto.projectId,
      region: dto.region,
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
  @ApiOperation({ summary: 'Get time-series metrics for an Pub/Sub instance' })
  @RequirePermissions('monitoring:queue-pubsub:read')
  @ApiParam({ name: 'id', type: 'string', description: 'Instance UUID' })
  @ApiQuery({
    name: 'metricNames',
    required: true,
    type: [String],
    description: 'Metric names to query (e.g. db.pubsub.clients_connected)',
  })
  @ApiQuery({ name: 'from', required: false, description: 'Start time (ISO 8601)' })
  @ApiQuery({ name: 'to', required: false, description: 'End time (ISO 8601)' })
  @ApiQuery({
    name: 'step',
    required: false,
    type: Number,
    description: 'Aggregation step in seconds',
  })
  @ApiQuery({ name: 'timezone', required: false, description: 'Timezone (IANA)' })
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
    return this.queryInstanceMetrics(req, id, metricNames, from, to, step, timezone);
  }

  // Frontend-compatible alias: GET /:id/metrics
  @Get(':id/metrics')
  @ApiOperation({
    summary: 'Get time-series metrics for an Pub/Sub instance (alias for GET /:id/metrics)',
  })
  @RequirePermissions('monitoring:queue-pubsub:read')
  @ApiParam({ name: 'id', type: 'string', description: 'Instance UUID' })
  @ApiQuery({
    name: 'metricNames',
    required: true,
    type: [String],
    description: 'Metric names to query (e.g. db.pubsub.clients_connected)',
  })
  async getInstanceMetricsAlias(
    @Request() req: any,
    @Param('id') id: string,
    @Query('metricNames') metricNames?: string | string[],
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('step') step?: number,
    @Query('timezone') timezone?: string,
  ): Promise<any> {
    return this.queryInstanceMetrics(req, id, metricNames, from, to, step, timezone);
  }

  // ---------------------------------------------------------------------------
  // Instance Events (honest empty until an event store exists)
  // ---------------------------------------------------------------------------

  @Get(':id/events')
  @ApiOperation({ summary: 'List recent events for an Pub/Sub instance' })
  @RequirePermissions('monitoring:queue-pubsub:read')
  @ApiParam({ name: 'id', type: 'string', description: 'Instance UUID' })
  @ApiResponse({ status: 200, description: 'Instance events (empty until an event store exists)' })
  async getInstanceEvents(@Param('id') _id: string): Promise<any> {
    return { events: [] };
  }

  // ---------------------------------------------------------------------------
  // List & Detail
  // ---------------------------------------------------------------------------

  @Get()
  @ApiOperation({ summary: 'List all Pub/Sub instances' })
  @ApiResponse({ status: 200, description: 'List of Pub/Sub instances' })
  @RequirePermissions('monitoring:queue-pubsub:read')
  async listInstances(@Request() req: any): Promise<any> {
    const organizationId = req.user?.organizationId;
    const instances = await this.repo.findByOrgId(organizationId);
    return { instances: instances.map((i) => this.toResponseDto(i)) };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single Pub/Sub instance' })
  @ApiResponse({ status: 200, description: 'Pub/Sub instance detail' })
  @ApiResponse({ status: 404, description: 'Instance not found' })
  @RequirePermissions('monitoring:queue-pubsub:read')
  @ApiParam({ name: 'id', type: 'string', description: 'Instance UUID' })
  async getInstance(
    @Request() req: any,
    @Param('id') id: string,
  ): Promise<any> {
    const organizationId = req.user?.organizationId;
    const instance = await this.repo.findById(id, organizationId);
    if (!instance) throw new NotFoundException(`Instance ${id} not found`);
    return { instance: this.toResponseDto(instance) };
  }

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------

  private async queryInstanceMetrics(
    req: any,
    id: string,
    metricNames: string | string[] | undefined,
    from: string | undefined,
    to: string | undefined,
    step: number | undefined,
    timezone: string | undefined,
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
      new GetInstanceMetricsQuery(
        id,
        organizationId,
        names,
        fromTs,
        toTs,
        step,
        timezone,
      ),
    );
  }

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
