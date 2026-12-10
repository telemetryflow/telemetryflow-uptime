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
} from '../../application/queries';

// Presentation DTOs
import { RegisterCacheMemcacheInstanceDto } from '../dto/CacheMemcacheControllerDto';

// Infrastructure - concrete repository for direct injection (read-only endpoints)
import { CacheMemcacheInstanceRepository } from '../../infrastructure/persistence/repositories/CacheMemcacheInstanceRepository';

@ApiTags('Cache Monitoring - Memcache')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('cache-monitoring/memcache')
export class CacheMemcacheMonitoringController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
    private readonly repo: CacheMemcacheInstanceRepository,
  ) {}

  // ---------------------------------------------------------------------------
  // List & Detail
  // ---------------------------------------------------------------------------

  @Get()
  @ApiOperation({ summary: 'List all Memcache instances' })
  @ApiResponse({ status: 200, description: 'List of Memcache instances' })
  @RequirePermissions('monitoring:cache-memcache:read')
  async listInstances(@Request() req: any): Promise<any> {
    const organizationId = req.user?.organizationId;
    const instances = await this.repo.findByOrgId(organizationId);
    return { instances: instances.map((i) => this.toResponseDto(i)) };
  }

  // ---------------------------------------------------------------------------
  // Overview
  // ---------------------------------------------------------------------------

  @Get('overview')
  @ApiOperation({ summary: 'Get an aggregated overview of all Memcache instances' })
  @ApiResponse({ status: 200, description: 'Aggregated Memcache overview' })
  @RequirePermissions('monitoring:cache-memcache:read')
  async getOverview(@Request() req: any): Promise<any> {
    const organizationId = req.user?.organizationId;
    return this.queryBus.execute(new GetOverviewQuery(organizationId));
  }

  // ---------------------------------------------------------------------------
  // Instance Registration
  // ---------------------------------------------------------------------------

  @Post('instances')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Register a new Memcache cache instance for monitoring' })
  @RequirePermissions('monitoring:cache-memcache:write')
  @ApiResponse({ status: 201, description: 'Instance registered' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  async registerInstance(
    @Request() req: any,
    @Body() dto: RegisterCacheMemcacheInstanceDto,
  ): Promise<any> {
    const organizationId = req.user?.organizationId;
    const connectionConfig = {
      host: dto.host,
      port: dto.port,
      username: dto.username,
      password: dto.password,
      database: dto.database ?? 0,
      tlsEnabled: dto.tlsEnabled ?? false,
      sentinels: dto.sentinels,
      clusterNodes: dto.clusterNodes,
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
  @ApiOperation({ summary: 'Get time-series metrics for a Memcache instance' })
  @RequirePermissions('monitoring:cache-memcache:read')
  @ApiParam({ name: 'id', type: 'string', description: 'Instance UUID' })
  @ApiQuery({
    name: 'metricNames',
    required: true,
    type: [String],
    description: 'Metric names to query (e.g. db.memcache.current_connections)',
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
    summary: 'Get time-series metrics for a Memcache instance (alias for GET /:id/metrics)',
  })
  @RequirePermissions('monitoring:cache-memcache:read')
  @ApiParam({ name: 'id', type: 'string', description: 'Instance UUID' })
  @ApiQuery({
    name: 'metricNames',
    required: true,
    type: [String],
    description: 'Metric names to query (e.g. db.memcache.current_connections)',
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
  // Instance Detail
  // ---------------------------------------------------------------------------

  @Get(':id')
  @ApiOperation({ summary: 'Get a single Memcache instance' })
  @ApiResponse({ status: 200, description: 'Memcache instance detail' })
  @ApiResponse({ status: 404, description: 'Instance not found' })
  @RequirePermissions('monitoring:cache-memcache:read')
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
