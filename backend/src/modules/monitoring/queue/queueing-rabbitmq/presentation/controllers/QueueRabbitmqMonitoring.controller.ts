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
  GetSummaryQuery,
  GetQueuesQuery,
  GetExchangesQuery,
  GetInstanceMetricsQuery,
  GetOverviewQuery,
} from '../../application/queries';

// Presentation DTOs
import { RegisterQueueRabbitmqInstanceDto } from '../dto/QueueRabbitmqControllerDto';

// Infrastructure - direct repository access for list/detail queries
import { QueueRabbitmqInstanceRepository } from '../../infrastructure/persistence/repositories/QueueRabbitmqInstanceRepository';

@ApiTags('Queueing Monitoring - RabbitMQ')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('queueing-monitoring/rabbitmq')
export class QueueRabbitmqMonitoringController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
    private readonly repo: QueueRabbitmqInstanceRepository,
  ) {}

  // ---------------------------------------------------------------------------
  // Overview
  // ---------------------------------------------------------------------------

  @Get('overview')
  @ApiOperation({ summary: 'Get an aggregated overview of all RabbitMQ instances' })
  @ApiResponse({ status: 200, description: 'Aggregated RabbitMQ overview' })
  @RequirePermissions('monitoring:queueing-rabbitmq:read')
  async getOverview(@Request() req: any): Promise<any> {
    const organizationId = req.user?.organizationId;
    return this.queryBus.execute(new GetOverviewQuery(organizationId));
  }

  // ---------------------------------------------------------------------------
  // Instance Registration
  // ---------------------------------------------------------------------------

  @Post('instances')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Register a new RabbitMQ queueing instance for monitoring' })
  @RequirePermissions('monitoring:queueing-rabbitmq:write')
  @ApiResponse({ status: 201, description: 'Instance registered' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  async registerInstance(
    @Request() req: any,
    @Body() dto: RegisterQueueRabbitmqInstanceDto,
  ): Promise<any> {
    const organizationId = req.user?.organizationId;
    const connectionConfig = {
      host: dto.host,
      port: dto.port,
      username: dto.username,
      password: dto.password,
      tlsEnabled: dto.tlsEnabled ?? false,
      vhost: dto.vhost,
      managementPort: dto.managementPort,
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
  @ApiOperation({ summary: 'Get time-series metrics for a RabbitMQ instance' })
  @RequirePermissions('monitoring:queueing-rabbitmq:read')
  @ApiParam({ name: 'id', type: 'string', description: 'Instance UUID' })
  @ApiQuery({
    name: 'metricNames',
    required: true,
    type: [String],
    description: 'Metric names to query (e.g. db.rabbitmq.messages_total)',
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

  // Frontend-compatible alias: GET /:id/metrics (in addition to instances/:id/metrics)
  @Get(':id/metrics')
  @ApiOperation({
    summary: 'Get time-series metrics for a RabbitMQ instance (alias for GET /:id/metrics)',
  })
  @RequirePermissions('monitoring:queueing-rabbitmq:read')
  @ApiParam({ name: 'id', type: 'string', description: 'Instance UUID' })
  @ApiQuery({
    name: 'metricNames',
    required: true,
    type: [String],
    description: 'Metric names to query (e.g. db.rabbitmq.messages_total)',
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
  // Instance Listing & Detail
  // ---------------------------------------------------------------------------


  @Get('summary')
  @ApiOperation({ summary: 'Org-wide fleet KPI summary from latest metrics' })
  @ApiResponse({ status: 200, description: 'Aggregated summary' })
  @RequirePermissions('monitoring:queue-rabbitmq:read')
  async getSummary(@Request() req: any, @Param('id') _id?: string): Promise<any> {
    const organizationId = req.user?.organizationId;
    return this.queryBus.execute(new GetSummaryQuery(organizationId));
  }

  @Get('queues')
  @ApiOperation({ summary: 'List queues derived from per-entity metrics' })
  @ApiResponse({ status: 200, description: 'queues (empty until the agent emits per-entity metrics)' })
  @RequirePermissions('monitoring:queue-rabbitmq:read')
  async getQueues(@Request() req: any, @Param('id') _id?: string): Promise<any> {
    const organizationId = req.user?.organizationId;
    const queues = await this.queryBus.execute(
      new GetQueuesQuery(organizationId),
    );
    return { queues };
  }

  @Get('exchanges')
  @ApiOperation({ summary: 'List exchanges derived from per-entity metrics' })
  @ApiResponse({ status: 200, description: 'exchanges (empty until the agent emits per-entity metrics)' })
  @RequirePermissions('monitoring:queue-rabbitmq:read')
  async getExchanges(@Request() req: any, @Param('id') _id?: string): Promise<any> {
    const organizationId = req.user?.organizationId;
    const exchanges = await this.queryBus.execute(
      new GetExchangesQuery(organizationId),
    );
    return { exchanges };
  }

  @Get()
  @ApiOperation({ summary: 'List all RabbitMQ instances' })
  @ApiResponse({ status: 200, description: 'List of RabbitMQ instances' })
  @RequirePermissions('monitoring:queueing-rabbitmq:read')
  async listInstances(@Request() req: any): Promise<any> {
    const organizationId = req.user?.organizationId;
    const instances = await this.repo.findByOrgId(organizationId);
    return { instances: instances.map((i) => this.toResponseDto(i)) };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single RabbitMQ instance' })
  @RequirePermissions('monitoring:queueing-rabbitmq:read')
  @ApiParam({ name: 'id', type: 'string', description: 'Instance UUID' })
  @ApiResponse({ status: 200, description: 'RabbitMQ instance detail' })
  @ApiResponse({ status: 404, description: 'Instance not found' })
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

  private toResponseDto(instance: any): any {
    if (!instance) return instance;
    const cfg = instance.connectionConfig ?? {};
    // Mask sensitive fields before returning over the API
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
