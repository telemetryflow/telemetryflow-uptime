import { resolveOrganizationId } from "@/shared/utils/org-resolver";
import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Query,
  Body,
  Request,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import { JwtAuthGuard } from '@/modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/modules/auth/guards/permissions.guard';
import { RequirePermissions } from '@/modules/auth/decorators/permissions.decorator';
import { CreateCredentialCommand } from '../../application/commands/create-credential.command';
import { UpdateCredentialCommand } from '../../application/commands/update-credential.command';
import { DeleteCredentialCommand } from '../../application/commands/delete-credential.command';
import { ValidateCredentialCommand } from '../../application/commands/validate-credential.command';
import { RegisterInstanceCommand } from '../../application/commands/register-instance.command';
import { UpdateInstanceCommand } from '../../application/commands/update-instance.command';
import { DeleteInstanceCommand } from '../../application/commands/delete-instance.command';
import { AiAnalysisCommand } from '../../application/commands/ai-analysis.command';
import { GetCredentialsQuery } from '../../application/queries/get-credentials.query';
import { GetCredentialByIdQuery } from '../../application/queries/get-credential-by-id.query';
import { GetInstancesQuery } from '../../application/queries/get-instances.query';
import { GetInstanceByIdQuery } from '../../application/queries/get-instance-by-id.query';
import { DiscoverInstancesQuery } from '../../application/queries/discover-instances.query';
import { GetReplicasQuery } from '../../application/queries/get-replicas.query';
import { GetMetricsQuery } from '../../application/queries/get-metrics.query';
import { GetQueriesQuery } from '../../application/queries/get-queries.query';
import { GetSlowQueriesQuery } from '../../application/queries/get-slow-queries.query';
import { GetEventsQuery } from '../../application/queries/get-events.query';
import { GetPerformanceInsightsQuery } from '../../application/queries/get-performance-insights.query';
import { GetOverviewQuery } from '../../application/queries/get-overview.query';
import { CreateCredentialDto } from '../dto/create-credential.dto';
import { UpdateCredentialDto } from '../dto/update-credential.dto';
import { RegisterRdsPgInstanceDto } from '../dto/register-instance.dto';
import { UpdateRdsPgInstanceDto } from '../dto/update-instance.dto';
import { DiscoverInstancesQueryDto } from '../dto/discover-instances-query.dto';
import { QueryMetricsDto } from '../dto/query-metrics.dto';
import { QueryQueriesDto } from '../dto/query-queries.dto';
import { QueryEventsDto } from '../dto/query-events.dto';
import { QueryPerformanceInsightsDto } from '../dto/query-performance-insights.dto';
import { OverviewQueryDto } from '../dto/overview-query.dto';

function getOrgId(req: any): string {
  return resolveOrganizationId(req);
}

@ApiTags('DB Monitoring - AWS RDS PostgreSQL')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('db-monitoring/aws-rds-postgresql')
export class AwsRdsPostgresqlMonitoringController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  // ──────────────────────────────────────────────────────────────
  // Health Check
  // ──────────────────────────────────────────────────────────────

  @Get('health')
  @RequirePermissions('monitoring:db-aws-rds-postgresql:read')
  @ApiOperation({ summary: 'Health check', description: 'Liveness probe for the AWS RDS PostgreSQL monitoring module.' })
  @ApiResponse({ status: 200, description: 'Module health status' })
  async health() {
    return { status: 'ok', module: 'db-aws-rds-postgresql', timestamp: new Date().toISOString() };
  }

  // ──────────────────────────────────────────────────────────────
  // Overview
  // ──────────────────────────────────────────────────────────────

  @Get('overview')
  @RequirePermissions('monitoring:db-aws-rds-postgresql:read')
  @ApiOperation({ summary: 'Get RDS PostgreSQL overview', description: 'Returns a dashboard overview aggregating instances, credentials, and recent activity for the organization.' })
  @ApiResponse({ status: 200, description: 'Overview data' })
  @ApiResponse({ status: 400, description: 'Invalid query parameters' })
  async getOverview(
    @Request() req: any,
    @Query() dto: OverviewQueryDto,
  ) {
    return this.queryBus.execute(
      new GetOverviewQuery(
        getOrgId(req),
        dto.start ? new Date(dto.start) : undefined,
        dto.end ? new Date(dto.end) : undefined,
      ),
    );
  }

  // ──────────────────────────────────────────────────────────────
  // Credentials CRUD
  // ──────────────────────────────────────────────────────────────

  @Get('credentials')
  @RequirePermissions('monitoring:db-aws-rds-postgresql:read')
  @ApiOperation({ summary: 'List AWS credentials', description: 'Returns a paginated list of AWS credential references stored for the organization.' })
  @ApiResponse({ status: 200, description: 'List of credentials' })
  @ApiResponse({ status: 400, description: 'Invalid query parameters' })
  async listCredentials(
    @Request() req: any,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.queryBus.execute(
      new GetCredentialsQuery(
        getOrgId(req),
        page ? Number(page) : undefined,
        limit ? Number(limit) : undefined,
      ),
    );
  }

  @Post('credentials')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('monitoring:db-aws-rds-postgresql:write')
  @ApiOperation({ summary: 'Create AWS credential', description: 'Stores an AWS credential reference (key/secret or role ARN) used to discover and monitor RDS instances.' })
  @ApiResponse({ status: 201, description: 'Credential created' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  async createCredential(@Request() req: any, @Body() dto: CreateCredentialDto) {
    return this.commandBus.execute(
      new CreateCredentialCommand(
        getOrgId(req),
        dto.name,
        dto.credentialType,
        dto.accessKeyId,
        dto.secretAccessKey,
        dto.roleArn,
        dto.externalId,
        dto.region,
        dto.workspaceId,
      ),
    );
  }

  @Get('credentials/:id')
  @RequirePermissions('monitoring:db-aws-rds-postgresql:read')
  @ApiOperation({ summary: 'Get credential by ID', description: 'Returns metadata for a single stored credential; secret material is not returned.' })
  @ApiParam({ name: 'id', type: 'string', description: 'Credential UUID' })
  @ApiResponse({ status: 200, description: 'Credential details' })
  @ApiResponse({ status: 400, description: 'Invalid UUID' })
  @ApiResponse({ status: 404, description: 'Credential not found' })
  async getCredential(
    @Request() req: any,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.queryBus.execute(
      new GetCredentialByIdQuery(id, getOrgId(req)),
    );
  }

  @Patch('credentials/:id')
  @RequirePermissions('monitoring:db-aws-rds-postgresql:write')
  @ApiOperation({ summary: 'Update credential', description: 'Updates mutable fields of a stored credential reference.' })
  @ApiParam({ name: 'id', type: 'string', description: 'Credential UUID' })
  @ApiResponse({ status: 200, description: 'Credential updated' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 404, description: 'Credential not found' })
  async updateCredential(
    @Request() req: any,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCredentialDto,
  ) {
    return this.commandBus.execute(
      new UpdateCredentialCommand(
        id,
        getOrgId(req),
        dto.name,
        dto.accessKeyId,
        dto.secretAccessKey,
        dto.roleArn,
        dto.externalId,
        dto.region,
      ),
    );
  }

  @Delete('credentials/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions('monitoring:db-aws-rds-postgresql:write')
  @ApiOperation({ summary: 'Delete credential', description: 'Removes the credential reference from the platform; AWS is not modified.' })
  @ApiParam({ name: 'id', type: 'string', description: 'Credential UUID' })
  @ApiResponse({ status: 204, description: 'Credential deleted' })
  @ApiResponse({ status: 400, description: 'Invalid UUID' })
  @ApiResponse({ status: 404, description: 'Credential not found' })
  async deleteCredential(
    @Request() req: any,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.commandBus.execute(
      new DeleteCredentialCommand(id, getOrgId(req)),
    );
  }

  @Post('credentials/:id/validate')
  @RequirePermissions('monitoring:db-aws-rds-postgresql:write')
  @ApiOperation({ summary: 'Validate credential via STS', description: 'Calls AWS STS GetCallerIdentity to verify the credential can assume the intended principal.' })
  @ApiParam({ name: 'id', type: 'string', description: 'Credential UUID' })
  @ApiResponse({ status: 200, description: 'Validation result' })
  @ApiResponse({ status: 400, description: 'Invalid UUID' })
  @ApiResponse({ status: 404, description: 'Credential not found' })
  async validateCredential(
    @Request() req: any,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.commandBus.execute(
      new ValidateCredentialCommand(id, getOrgId(req)),
    );
  }

  // ──────────────────────────────────────────────────────────────
  // Instances CRUD + Discover
  // ──────────────────────────────────────────────────────────────

  @Get('instances')
  @RequirePermissions('monitoring:db-aws-rds-postgresql:read')
  @ApiOperation({ summary: 'List RDS PostgreSQL instances', description: 'Returns a paginated list of registered RDS PostgreSQL instances with optional filters.' })
  @ApiResponse({ status: 200, description: 'List of instances' })
  @ApiResponse({ status: 400, description: 'Invalid query parameters' })
  async listInstances(
    @Request() req: any,
    @Query('status') status?: string,
    @Query('engineVersion') engineVersion?: string,
    @Query('region') region?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.queryBus.execute(
      new GetInstancesQuery(
        getOrgId(req),
        status,
        engineVersion,
        region,
        page ? Number(page) : undefined,
        limit ? Number(limit) : undefined,
      ),
    );
  }

  @Post('instances/discover')
  @RequirePermissions('monitoring:db-aws-rds-postgresql:write')
  @ApiOperation({ summary: 'Discover available PostgreSQL instances from AWS', description: 'Uses the supplied credential to enumerate RDS PostgreSQL instances visible to the principal.' })
  @ApiResponse({ status: 200, description: 'Discovered instances' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  async discoverInstances(
    @Request() req: any,
    @Body() dto: DiscoverInstancesQueryDto,
  ) {
    return this.queryBus.execute(
      new DiscoverInstancesQuery(getOrgId(req), dto.credentialId),
    );
  }

  @Post('instances')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('monitoring:db-aws-rds-postgresql:write')
  @ApiOperation({ summary: 'Register RDS PostgreSQL instance', description: 'Registers an existing RDS PostgreSQL instance for monitoring and associates it with a credential and optional agent connection.' })
  @ApiResponse({ status: 201, description: 'Instance registered' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  async registerInstance(@Request() req: any, @Body() dto: RegisterRdsPgInstanceDto) {
    return this.commandBus.execute(
      new RegisterInstanceCommand(
        getOrgId(req),
        dto.credentialId,
        dto.dbInstanceIdentifier,
        dto.displayName,
        dto.agentConnectionId,
        dto.workspaceId,
      ),
    );
  }

  @Get('instances/:id')
  @RequirePermissions('monitoring:db-aws-rds-postgresql:read')
  @ApiOperation({ summary: 'Get instance detail', description: 'Returns full detail for a registered RDS PostgreSQL instance.' })
  @ApiParam({ name: 'id', type: 'string', description: 'Instance UUID' })
  @ApiResponse({ status: 200, description: 'Instance detail' })
  @ApiResponse({ status: 400, description: 'Invalid UUID' })
  @ApiResponse({ status: 404, description: 'Instance not found' })
  async getInstance(
    @Request() req: any,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.queryBus.execute(
      new GetInstanceByIdQuery(id, getOrgId(req)),
    );
  }

  @Patch('instances/:id')
  @RequirePermissions('monitoring:db-aws-rds-postgresql:write')
  @ApiOperation({ summary: 'Update instance settings', description: 'Updates mutable settings such as display name, collection toggle, and agent association.' })
  @ApiParam({ name: 'id', type: 'string', description: 'Instance UUID' })
  @ApiResponse({ status: 200, description: 'Instance updated' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 404, description: 'Instance not found' })
  async updateInstance(
    @Request() req: any,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateRdsPgInstanceDto,
  ) {
    return this.commandBus.execute(
      new UpdateInstanceCommand(
        id,
        getOrgId(req),
        dto.displayName,
        dto.collectionEnabled,
        dto.agentConnectionId,
      ),
    );
  }

  @Delete('instances/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions('monitoring:db-aws-rds-postgresql:write')
  @ApiOperation({ summary: 'Deregister instance', description: 'Removes the instance from monitoring (soft-delete); the AWS RDS instance is not modified.' })
  @ApiParam({ name: 'id', type: 'string', description: 'Instance UUID' })
  @ApiResponse({ status: 204, description: 'Instance deregistered' })
  @ApiResponse({ status: 400, description: 'Invalid UUID' })
  @ApiResponse({ status: 404, description: 'Instance not found' })
  async deleteInstance(
    @Request() req: any,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.commandBus.execute(
      new DeleteInstanceCommand(id, getOrgId(req)),
    );
  }

  // ──────────────────────────────────────────────────────────────
  // Metrics
  // ──────────────────────────────────────────────────────────────

  @Get('instances/:id/metrics')
  @RequirePermissions('monitoring:db-aws-rds-postgresql:read')
  @ApiOperation({ summary: 'Get instance metrics', description: 'Returns time-series metrics for the instance sourced from CloudWatch and/or the TFO agent.' })
  @ApiParam({ name: 'id', type: 'string', description: 'Instance UUID' })
  @ApiResponse({ status: 200, description: 'Time-series metrics' })
  @ApiResponse({ status: 400, description: 'Invalid query parameters' })
  @ApiResponse({ status: 404, description: 'Instance not found' })
  async getMetrics(
    @Request() req: any,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() dto: QueryMetricsDto,
  ) {
    const metricNames = dto.metricNames?.split(',').filter(Boolean) ?? [];
    const from = dto.start ? new Date(dto.start) : new Date(Date.now() - 3600_000);
    const to = dto.end ? new Date(dto.end) : new Date();

    return this.queryBus.execute(
      new GetMetricsQuery(
        id,
        getOrgId(req),
        metricNames,
        from,
        to,
        dto.step ?? '1m',
        dto.source,
      ),
    );
  }

  // ──────────────────────────────────────────────────────────────
  // Queries (Top SQL from pg_stat_statements)
  // ──────────────────────────────────────────────────────────────

  @Get('instances/:id/queries')
  @RequirePermissions('monitoring:db-aws-rds-postgresql:read')
  @ApiOperation({ summary: 'Get top queries from pg_stat_statements', description: 'Returns aggregated query statistics collected by the TFO agent from pg_stat_statements.' })
  @ApiParam({ name: 'id', type: 'string', description: 'Instance UUID' })
  @ApiResponse({ status: 200, description: 'Top queries' })
  @ApiResponse({ status: 400, description: 'Invalid query parameters' })
  @ApiResponse({ status: 404, description: 'Instance not found' })
  async getQueries(
    @Request() req: any,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() dto: QueryQueriesDto,
  ) {
    return this.queryBus.execute(
      new GetQueriesQuery(
        id,
        getOrgId(req),
        dto.page,
        dto.limit,
        dto.sortBy,
        dto.sortOrder,
        dto.timeStart ? new Date(dto.timeStart) : undefined,
        dto.timeEnd ? new Date(dto.timeEnd) : undefined,
        dto.minLatencyMs,
        dto.databaseName,
        dto.user,
      ),
    );
  }

  // ──────────────────────────────────────────────────────────────
  // Slow Queries (from PostgreSQL log)
  // ──────────────────────────────────────────────────────────────

  @Get('instances/:id/slow-queries')
  @RequirePermissions('monitoring:db-aws-rds-postgresql:read')
  @ApiOperation({ summary: 'Get slow queries from PostgreSQL log', description: 'Returns slow query log entries captured by the TFO agent for the instance.' })
  @ApiParam({ name: 'id', type: 'string', description: 'Instance UUID' })
  @ApiResponse({ status: 200, description: 'Slow query log entries' })
  @ApiResponse({ status: 400, description: 'Invalid query parameters' })
  @ApiResponse({ status: 404, description: 'Instance not found' })
  async getSlowQueries(
    @Request() req: any,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() dto: QueryQueriesDto,
  ) {
    return this.queryBus.execute(
      new GetSlowQueriesQuery(
        id,
        getOrgId(req),
        dto.timeStart ? new Date(dto.timeStart) : undefined,
        dto.timeEnd ? new Date(dto.timeEnd) : undefined,
        dto.minLatencyMs,
        dto.databaseName,
        dto.user,
        undefined, // logLevel
        dto.page,
        dto.limit,
      ),
    );
  }

  // ──────────────────────────────────────────────────────────────
  // Events
  // ──────────────────────────────────────────────────────────────

  @Get('instances/:id/events')
  @RequirePermissions('monitoring:db-aws-rds-postgresql:read')
  @ApiOperation({ summary: 'Get RDS events', description: 'Returns RDS lifecycle and performance events for the instance within the requested time window.' })
  @ApiParam({ name: 'id', type: 'string', description: 'Instance UUID' })
  @ApiResponse({ status: 200, description: 'RDS events' })
  @ApiResponse({ status: 400, description: 'Invalid query parameters' })
  @ApiResponse({ status: 404, description: 'Instance not found' })
  async getEvents(
    @Request() req: any,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() dto: QueryEventsDto,
  ) {
    return this.queryBus.execute(
      new GetEventsQuery(
        id,
        getOrgId(req),
        dto.eventCategory,
        dto.timeStart ? new Date(dto.timeStart) : undefined,
        dto.timeEnd ? new Date(dto.timeEnd) : undefined,
        dto.page,
        dto.limit,
      ),
    );
  }

  // ──────────────────────────────────────────────────────────────
  // Performance Insights
  // ──────────────────────────────────────────────────────────────

  @Get('instances/:id/performance-insights')
  @RequirePermissions('monitoring:db-aws-rds-postgresql:read')
  @ApiOperation({ summary: 'Get Performance Insights data', description: 'Returns AWS Performance Insights dimensions (top SQL, waits) for the instance.' })
  @ApiParam({ name: 'id', type: 'string', description: 'Instance UUID' })
  @ApiResponse({ status: 200, description: 'Performance Insights data' })
  @ApiResponse({ status: 400, description: 'Invalid query parameters' })
  @ApiResponse({ status: 404, description: 'Instance not found' })
  async getPerformanceInsights(
    @Request() req: any,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() dto: QueryPerformanceInsightsDto,
  ) {
    const from = dto.start ? new Date(dto.start) : new Date(Date.now() - 3600_000);
    const to = dto.end ? new Date(dto.end) : new Date();

    return this.queryBus.execute(
      new GetPerformanceInsightsQuery(
        id,
        getOrgId(req),
        from,
        to,
        dto.dimensionGroup,
      ),
    );
  }

  // ──────────────────────────────────────────────────────────────
  // Replicas
  // ──────────────────────────────────────────────────────────────

  @Get('instances/:id/replicas')
  @RequirePermissions('monitoring:db-aws-rds-postgresql:read')
  @ApiOperation({ summary: 'Get replicas for a primary instance', description: 'Returns read replicas associated with the given primary instance.' })
  @ApiParam({ name: 'id', type: 'string', description: 'Instance UUID' })
  @ApiResponse({ status: 200, description: 'List of replicas' })
  @ApiResponse({ status: 400, description: 'Invalid UUID' })
  @ApiResponse({ status: 404, description: 'Instance not found' })
  async getReplicas(
    @Request() req: any,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.queryBus.execute(
      new GetReplicasQuery(id, getOrgId(req)),
    );
  }

  // ──────────────────────────────────────────────────────────────
  // AI Analysis
  // ──────────────────────────────────────────────────────────────

  @Post('instances/:id/ai-analysis')
  @RequirePermissions('monitoring:db-aws-rds-postgresql:write')
  @ApiOperation({ summary: 'Run AI-powered analysis on instance', description: 'Triggers an asynchronous AI analysis of the instance metrics and query statistics.' })
  @ApiParam({ name: 'id', type: 'string', description: 'Instance UUID' })
  @ApiResponse({ status: 200, description: 'Analysis result or job reference' })
  @ApiResponse({ status: 400, description: 'Invalid UUID' })
  @ApiResponse({ status: 404, description: 'Instance not found' })
  async runAiAnalysis(
    @Request() req: any,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.commandBus.execute(
      new AiAnalysisCommand(id, getOrgId(req)),
    );
  }
}
