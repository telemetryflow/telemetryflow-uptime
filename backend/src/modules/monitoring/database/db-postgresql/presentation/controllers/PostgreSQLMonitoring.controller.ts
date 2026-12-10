import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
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
import { LLMRateLimiterGuard, LLMRateLimit } from '@/modules/llm/infrastructure/guards';

// DTOs
import {
  RegisterPgInstanceDto,
  UpdatePgInstanceDto,
  InstanceResponseDto,
  InstanceMetricsRequestDto,
  QueryPerformanceDto,
  TableStatsResponseDto,
  IndexStatsResponseDto,
  VacuumStatusResponseDto,
  ReplicationStatusResponseDto,
  LockInfoResponseDto,
  OverviewResponseDto,
} from '../../application/dto';

// Commands
import {
  RegisterInstanceCommand,
  UpdateInstanceCommand,
  DeregisterInstanceCommand,
  TestConnectionCommand,
  AnalyzeQueryCommand,
  AnalyzeVacuumCommand,
  AnalyzeIndexesCommand,
} from '../../application/commands';

// Queries
import {
  ListInstancesQuery,
  GetInstanceQuery,
  GetInstanceMetricsQuery,
  GetInstanceQueriesQuery,
  GetQueryDetailQuery,
  GetQueryExplainQuery,
  GetTableStatsQuery,
  GetIndexStatsQuery,
  GetVacuumStatusQuery,
  GetReplicationStatusQuery,
  GetLockInfoQuery,
  GetOverviewQuery,
} from '../../application/queries';

@ApiTags('Database Monitoring - PostgreSQL')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('db-monitoring/postgresql')
export class PostgreSQLMonitoringController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  // ---------------------------------------------------------------------------
  // Instance CRUD
  // ---------------------------------------------------------------------------

  @Get('instances')
  @ApiOperation({ summary: 'List all registered PostgreSQL instances' })
  @ApiQuery({ name: 'status', required: false, description: 'Filter by instance status' })
  @ApiQuery({ name: 'provider', required: false, description: 'Filter by provider' })
  @ApiResponse({ status: 200, description: 'List of instances', type: [InstanceResponseDto] })
  @RequirePermissions('monitoring:db-postgresql:read')
  async listInstances(
    @Request() req: any,
    @Query('status') status?: string,
    @Query('provider') provider?: string,
  ): Promise<InstanceResponseDto[]> {
    const organizationId = req.user?.organizationId;
    return this.queryBus.execute(
      new ListInstancesQuery(organizationId, 1, 100, status, provider),
    );
  }

  @Get('instances/:id')
  @ApiOperation({ summary: 'Get a single PostgreSQL instance by ID' })
  @RequirePermissions('monitoring:db-postgresql:read')
  @ApiParam({ name: 'id', type: 'string', description: 'Instance UUID' })
  @ApiResponse({ status: 200, description: 'Instance details', type: InstanceResponseDto })
  @ApiResponse({ status: 404, description: 'Instance not found' })
  async getInstance(
    @Request() req: any,
    @Param('id') id: string,
  ): Promise<InstanceResponseDto> {
    const organizationId = req.user?.organizationId;
    return this.queryBus.execute(
      new GetInstanceQuery(id, organizationId),
    );
  }

  @Post('instances')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Register a new PostgreSQL instance for monitoring' })
  @RequirePermissions('monitoring:db-postgresql:write')
  @ApiResponse({ status: 201, description: 'Instance registered', type: InstanceResponseDto })
  @ApiResponse({ status: 400, description: 'Validation error' })
  async registerInstance(
    @Request() req: any,
    @Body() dto: RegisterPgInstanceDto,
  ): Promise<InstanceResponseDto> {
    const organizationId = req.user?.organizationId;
    return this.commandBus.execute(
      new RegisterInstanceCommand(
        dto.name,
        dto.displayName,
        dto.host,
        dto.port,
        dto.user,
        dto.password,
        dto.dbname,
        dto.sslmode,
        dto.sslConfig,
        dto.collectionConfig,
        dto.provider,
        dto.region,
        dto.tags,
        organizationId,
        req.user?.workspaceId,
        req.user?.tenantId,
      ),
    );
  }

  @Put('instances/:id')
  @ApiOperation({ summary: 'Update a PostgreSQL instance configuration' })
  @RequirePermissions('monitoring:db-postgresql:write')
  @ApiParam({ name: 'id', type: 'string', description: 'Instance UUID' })
  @ApiResponse({ status: 200, description: 'Instance updated', type: InstanceResponseDto })
  @ApiResponse({ status: 404, description: 'Instance not found' })
  async updateInstance(
    @Request() req: any,
    @Param('id') id: string,
    @Body() dto: UpdatePgInstanceDto,
  ): Promise<InstanceResponseDto> {
    const organizationId = req.user?.organizationId;
    return this.commandBus.execute(
      new UpdateInstanceCommand(
        id,
        organizationId,
        dto.name,
        dto.displayName,
        dto.host,
        dto.port,
        dto.user,
        dto.password,
        dto.dbname,
        dto.sslmode,
        dto.sslConfig,
        dto.collectionConfig,
        dto.provider,
        dto.region,
        dto.tags,
        req.user?.workspaceId,
        req.user?.tenantId,
      ),
    );
  }

  @Delete('instances/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Deregister (soft-delete) a PostgreSQL instance' })
  @RequirePermissions('monitoring:db-postgresql:delete')
  @ApiParam({ name: 'id', type: 'string', description: 'Instance UUID' })
  @ApiResponse({ status: 204, description: 'Instance deregistered' })
  @ApiResponse({ status: 404, description: 'Instance not found' })
  async deregisterInstance(
    @Request() req: any,
    @Param('id') id: string,
  ): Promise<void> {
    const organizationId = req.user?.organizationId;
    return this.commandBus.execute(
      new DeregisterInstanceCommand(id, organizationId),
    );
  }

  // ---------------------------------------------------------------------------
  // Connection Testing
  // ---------------------------------------------------------------------------

  @Post('instances/:id/test-connection')
  @ApiOperation({ summary: 'Test connectivity to a PostgreSQL instance' })
  @RequirePermissions('monitoring:db-postgresql:write')
  @ApiParam({ name: 'id', type: 'string', description: 'Instance UUID' })
  @ApiResponse({ status: 200, description: 'Connection test result' })
  @ApiResponse({ status: 404, description: 'Instance not found' })
  async testConnection(
    @Request() req: any,
    @Param('id') id: string,
  ): Promise<{ success: boolean; latencyMs?: number; error?: string; version?: string }> {
    const organizationId = req.user?.organizationId;
    const instance: any = await this.queryBus.execute(
      new GetInstanceQuery(id, organizationId),
    );
    if (!instance?.instance) {
      return { success: false, error: 'Instance not found' };
    }
    const cfg = instance.instance.connectionConfig || instance.instance;
    return this.commandBus.execute(
      new TestConnectionCommand(
        cfg.host,
        cfg.port,
        cfg.user,
        cfg.password,
        cfg.dbname,
        cfg.sslmode,
      ),
    );
  }

  // ---------------------------------------------------------------------------
  // Metrics
  // ---------------------------------------------------------------------------

  @Get('instances/:id/metrics')
  @ApiOperation({ summary: 'Get time-series metrics for a PostgreSQL instance' })
  @RequirePermissions('monitoring:db-postgresql:read')
  @ApiParam({ name: 'id', type: 'string', description: 'Instance UUID' })
  @ApiQuery({ name: 'metricNames', required: true, type: [String], description: 'Metric names to query' })
  @ApiQuery({ name: 'from', required: true, description: 'Start time (ISO 8601)' })
  @ApiQuery({ name: 'to', required: true, description: 'End time (ISO 8601)' })
  @ApiQuery({ name: 'step', required: false, type: Number, description: 'Aggregation step in seconds' })
  @ApiQuery({ name: 'timezone', required: false, description: 'Timezone (IANA)' })
  @ApiResponse({ status: 200, description: 'Time-series metric data' })
  @ApiResponse({ status: 404, description: 'Instance not found' })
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
    const names = Array.isArray(metricNames) ? metricNames : (metricNames ? metricNames.split(',') : []);
    const fromTs = from ? new Date(from) : new Date(Date.now() - 3600_000);
    const toTs = to ? new Date(to) : new Date();
    return this.queryBus.execute(
      new GetInstanceMetricsQuery(id, organizationId, names, fromTs, toTs, step, timezone),
    );
  }

  // ---------------------------------------------------------------------------
  // Query Performance
  // ---------------------------------------------------------------------------

  @Get('instances/:id/queries')
  @ApiOperation({ summary: 'Get query performance statistics for an instance' })
  @RequirePermissions('monitoring:db-postgresql:read')
  @ApiParam({ name: 'id', type: 'string', description: 'Instance UUID' })
  @ApiQuery({ name: 'sortBy', required: false, description: 'Sort field (e.g. "meanExecTimeMs")', default: 'totalExecTimeMs' })
  @ApiQuery({ name: 'order', required: false, enum: ['asc', 'desc'], default: 'desc' })
  @ApiQuery({ name: 'limit', required: false, type: Number, default: 20 })
  @ApiQuery({ name: 'from', required: false, description: 'Start time (ISO 8601)' })
  @ApiQuery({ name: 'to', required: false, description: 'End time (ISO 8601)' })
  @ApiResponse({ status: 200, description: 'Query performance stats', type: [QueryPerformanceDto] })
  @ApiResponse({ status: 404, description: 'Instance not found' })
  async getInstanceQueries(
    @Request() req: any,
    @Param('id') id: string,
    @Query('sortBy') sortBy?: string,
    @Query('order') order?: string,
    @Query('limit') limit?: number,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ): Promise<QueryPerformanceDto[]> {
    const organizationId = req.user?.organizationId;
    const fromTs = from ? new Date(from) : new Date(Date.now() - 3600_000);
    const toTs = to ? new Date(to) : new Date();
    return this.queryBus.execute(
      new GetInstanceQueriesQuery(
        id,
        organizationId,
        sortBy ?? 'totalExecTimeMs',
        (order as 'asc' | 'desc') ?? 'desc',
        limit ?? 20,
        fromTs,
        toTs,
      ),
    );
  }

  @Get('instances/:id/queries/:queryid')
  @ApiOperation({ summary: 'Get detailed statistics for a specific query' })
  @RequirePermissions('monitoring:db-postgresql:read')
  @ApiParam({ name: 'id', type: 'string', description: 'Instance UUID' })
  @ApiParam({ name: 'queryid', type: 'string', description: 'Query ID from pg_stat_statements' })
  @ApiResponse({ status: 200, description: 'Query detail', type: QueryPerformanceDto })
  @ApiResponse({ status: 404, description: 'Query not found' })
  async getQueryDetail(
    @Request() req: any,
    @Param('id') id: string,
    @Param('queryid') queryid: string,
  ): Promise<QueryPerformanceDto> {
    const organizationId = req.user?.organizationId;
    return this.queryBus.execute(
      new GetQueryDetailQuery(id, parseInt(queryid, 10), organizationId, new Date(Date.now() - 86400_000), new Date()),
    );
  }

  @Get('instances/:id/queries/:queryid/explain')
  @ApiOperation({ summary: 'Get EXPLAIN plan for a specific query' })
  @RequirePermissions('monitoring:db-postgresql:read')
  @ApiParam({ name: 'id', type: 'string', description: 'Instance UUID' })
  @ApiParam({ name: 'queryid', type: 'string', description: 'Query ID from pg_stat_statements' })
  @ApiResponse({ status: 200, description: 'EXPLAIN plan output' })
  @ApiResponse({ status: 404, description: 'Query not found' })
  async getQueryExplain(
    @Request() req: any,
    @Param('id') id: string,
    @Param('queryid') queryid: string,
  ): Promise<{ plan: string; planJson?: Record<string, unknown> }> {
    const organizationId = req.user?.organizationId;
    return this.queryBus.execute(
      new GetQueryExplainQuery(id, parseInt(queryid, 10), organizationId),
    );
  }

  // ---------------------------------------------------------------------------
  // Table Statistics
  // ---------------------------------------------------------------------------

  @Get('instances/:id/tables')
  @ApiOperation({ summary: 'Get table-level statistics for an instance' })
  @RequirePermissions('monitoring:db-postgresql:read')
  @ApiParam({ name: 'id', type: 'string', description: 'Instance UUID' })
  @ApiQuery({ name: 'sortBy', required: false, description: 'Sort field', default: 'deadTup' })
  @ApiQuery({ name: 'order', required: false, enum: ['asc', 'desc'], default: 'desc' })
  @ApiQuery({ name: 'limit', required: false, type: Number, default: 50 })
  @ApiQuery({ name: 'schema', required: false, description: 'Filter by schema name' })
  @ApiResponse({ status: 200, description: 'Table statistics', type: [TableStatsResponseDto] })
  @ApiResponse({ status: 404, description: 'Instance not found' })
  async getTableStats(
    @Request() req: any,
    @Param('id') id: string,
    @Query('sortBy') sortBy?: string,
    @Query('order') order?: string,
    @Query('limit') limit?: number,
    @Query('schema') schema?: string,
  ): Promise<TableStatsResponseDto[]> {
    const organizationId = req.user?.organizationId;
    return this.queryBus.execute(
      new GetTableStatsQuery(
        id,
        organizationId,
        sortBy ?? 'deadTup',
        (order as 'asc' | 'desc') ?? 'desc',
        limit ?? 50,
        schema,
      ),
    );
  }

  // ---------------------------------------------------------------------------
  // Index Statistics
  // ---------------------------------------------------------------------------

  @Get('instances/:id/indexes')
  @ApiOperation({ summary: 'Get index usage statistics for an instance' })
  @RequirePermissions('monitoring:db-postgresql:read')
  @ApiParam({ name: 'id', type: 'string', description: 'Instance UUID' })
  @ApiQuery({ name: 'unusedOnly', required: false, type: Boolean, default: false, description: 'Show only unused indexes' })
  @ApiQuery({ name: 'bloatMin', required: false, type: Number, description: 'Minimum bloat percentage filter' })
  @ApiResponse({ status: 200, description: 'Index statistics', type: [IndexStatsResponseDto] })
  @ApiResponse({ status: 404, description: 'Instance not found' })
  async getIndexStats(
    @Request() req: any,
    @Param('id') id: string,
    @Query('unusedOnly') unusedOnly?: boolean,
    @Query('bloatMin') bloatMin?: number,
  ): Promise<IndexStatsResponseDto[]> {
    const organizationId = req.user?.organizationId;
    return this.queryBus.execute(
      new GetIndexStatsQuery(id, organizationId, 'idxScan', unusedOnly, bloatMin),
    );
  }

  // ---------------------------------------------------------------------------
  // Vacuum Status
  // ---------------------------------------------------------------------------

  @Get('instances/:id/vacuum')
  @ApiOperation({ summary: 'Get vacuum/autovacuum status for an instance' })
  @RequirePermissions('monitoring:db-postgresql:read')
  @ApiParam({ name: 'id', type: 'string', description: 'Instance UUID' })
  @ApiResponse({ status: 200, description: 'Vacuum status', type: VacuumStatusResponseDto })
  @ApiResponse({ status: 404, description: 'Instance not found' })
  async getVacuumStatus(
    @Request() req: any,
    @Param('id') id: string,
  ): Promise<VacuumStatusResponseDto> {
    const organizationId = req.user?.organizationId;
    return this.queryBus.execute(
      new GetVacuumStatusQuery(id, organizationId),
    );
  }

  // ---------------------------------------------------------------------------
  // Replication Status
  // ---------------------------------------------------------------------------

  @Get('instances/:id/replication')
  @ApiOperation({ summary: 'Get replication status for an instance' })
  @RequirePermissions('monitoring:db-postgresql:read')
  @ApiParam({ name: 'id', type: 'string', description: 'Instance UUID' })
  @ApiResponse({ status: 200, description: 'Replication status', type: ReplicationStatusResponseDto })
  @ApiResponse({ status: 404, description: 'Instance not found' })
  async getReplicationStatus(
    @Request() req: any,
    @Param('id') id: string,
  ): Promise<ReplicationStatusResponseDto> {
    const organizationId = req.user?.organizationId;
    return this.queryBus.execute(
      new GetReplicationStatusQuery(id, organizationId),
    );
  }

  // ---------------------------------------------------------------------------
  // Lock Information
  // ---------------------------------------------------------------------------

  @Get('instances/:id/locks')
  @ApiOperation({ summary: 'Get lock information for an instance' })
  @RequirePermissions('monitoring:db-postgresql:read')
  @ApiParam({ name: 'id', type: 'string', description: 'Instance UUID' })
  @ApiResponse({ status: 200, description: 'Lock information', type: LockInfoResponseDto })
  @ApiResponse({ status: 404, description: 'Instance not found' })
  async getLockInfo(
    @Request() req: any,
    @Param('id') id: string,
  ): Promise<LockInfoResponseDto> {
    const organizationId = req.user?.organizationId;
    return this.queryBus.execute(
      new GetLockInfoQuery(id, organizationId),
    );
  }

  // ---------------------------------------------------------------------------
  // Overview / Dashboard
  // ---------------------------------------------------------------------------

  @Get('overview')
  @ApiOperation({ summary: 'Get overview dashboard data for all PostgreSQL instances' })
  @RequirePermissions('monitoring:db-postgresql:read')
  @ApiResponse({ status: 200, description: 'Overview data', type: OverviewResponseDto })
  async getOverview(
    @Request() req: any,
  ): Promise<OverviewResponseDto> {
    const organizationId = req.user?.organizationId;
    return this.queryBus.execute(
      new GetOverviewQuery(organizationId),
    );
  }

  // ---------------------------------------------------------------------------
  // LLM-Powered Analysis
  // ---------------------------------------------------------------------------

  @Post('instances/:id/analyze/query')
  @UseGuards(LLMRateLimiterGuard)
  @LLMRateLimit(10)
  @ApiOperation({ summary: 'LLM-powered query optimization analysis' })
  @RequirePermissions('monitoring:db-postgresql:write')
  @ApiParam({ name: 'id', type: 'string', description: 'Instance UUID' })
  @ApiResponse({ status: 200, description: 'Query optimization analysis result' })
  @ApiResponse({ status: 429, description: 'LLM rate limit exceeded' })
  async analyzeQuery(
    @Request() req: any,
    @Param('id') id: string,
    @Body() body?: { queryid?: number },
  ): Promise<any> {
    const organizationId = req.user?.organizationId;
    return this.commandBus.execute(
      new AnalyzeQueryCommand(id, organizationId, body?.queryid),
    );
  }

  @Post('instances/:id/analyze/vacuum')
  @UseGuards(LLMRateLimiterGuard)
  @LLMRateLimit(10)
  @ApiOperation({ summary: 'LLM-powered vacuum/autovacuum tuning analysis' })
  @RequirePermissions('monitoring:db-postgresql:write')
  @ApiParam({ name: 'id', type: 'string', description: 'Instance UUID' })
  @ApiResponse({ status: 200, description: 'Vacuum tuning analysis result' })
  @ApiResponse({ status: 429, description: 'LLM rate limit exceeded' })
  async analyzeVacuum(
    @Request() req: any,
    @Param('id') id: string,
  ): Promise<any> {
    const organizationId = req.user?.organizationId;
    return this.commandBus.execute(
      new AnalyzeVacuumCommand(id, organizationId),
    );
  }

  @Post('instances/:id/analyze/indexes')
  @UseGuards(LLMRateLimiterGuard)
  @LLMRateLimit(10)
  @ApiOperation({ summary: 'LLM-powered index recommendation analysis' })
  @RequirePermissions('monitoring:db-postgresql:write')
  @ApiParam({ name: 'id', type: 'string', description: 'Instance UUID' })
  @ApiResponse({ status: 200, description: 'Index recommendation analysis result' })
  @ApiResponse({ status: 429, description: 'LLM rate limit exceeded' })
  async analyzeIndexes(
    @Request() req: any,
    @Param('id') id: string,
  ): Promise<any> {
    const organizationId = req.user?.organizationId;
    return this.commandBus.execute(
      new AnalyzeIndexesCommand(id, organizationId),
    );
  }
}
