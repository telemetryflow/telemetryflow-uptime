import { resolveOrganizationId } from "@/shared/utils/org-resolver";
import {
  Controller, Get, Post, Patch, Delete, Param, Query, Body, Request,
  ParseUUIDPipe, HttpCode, HttpStatus, UseGuards,
} from "@nestjs/common";
import { CommandBus, QueryBus } from "@nestjs/cqrs";
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse } from "@nestjs/swagger";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import {
  CreateCredentialCommand, UpdateCredentialCommand, DeleteCredentialCommand, ValidateCredentialCommand,
  RegisterInstanceCommand, UpdateInstanceCommand, DeleteInstanceCommand,
} from "../../application/commands";
import {
  GetCredentialsQuery, GetCredentialByIdQuery, GetInstancesQuery, GetInstanceByIdQuery,
  DiscoverInstancesQuery, GetReplicasQuery, GetMetricsQuery, GetQueriesQuery,
  GetSlowQueriesQuery, GetEventsQuery, GetPerformanceInsightsQuery, GetOverviewQuery,
} from "../../application/queries";
import {
  CreateCredentialDto, UpdateCredentialDto, RegisterRdsMysqlInstanceDto, UpdateRdsMysqlInstanceDto,
  QueryMetricsDto, QueryQueriesDto, QueryEventsDto, QueryPerformanceInsightsDto,
} from "../../application/dto";

@ApiTags("DB Monitoring - AWS RDS MySQL")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller("db-monitoring/aws-rds-mysql")
export class AwsRdsMysqlMonitoringController {
  constructor(private readonly commandBus: CommandBus, private readonly queryBus: QueryBus) {}

  private getOrgId(req: any): string {
    return resolveOrganizationId(req);
  }

  // ── Overview ───────────────────────────────────────────────────────────

  @Get("overview")
  @ApiOperation({ summary: 'Get AWS RDS MySQL fleet overview' })
  @ApiResponse({ status: 200, description: 'Fleet overview stats' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-aws-rds-mysql:read")
  async getOverview(@Request() req: any) {
    return this.queryBus.execute(new GetOverviewQuery(this.getOrgId(req)));
  }

  // ── Credentials ────────────────────────────────────────────────────────

  @Get("credentials")
  @ApiOperation({ summary: 'List AWS credentials for RDS MySQL monitoring' })
  @ApiResponse({ status: 200, description: 'List of credentials' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-aws-rds-mysql:read")
  async listCredentials(@Request() req: any, @Query("page") page?: string, @Query("limit") limit?: string) {
    return this.queryBus.execute(new GetCredentialsQuery(this.getOrgId(req), page ? Number(page) : undefined, limit ? Number(limit) : undefined));
  }

  @Get("credentials/:id")
  @ApiOperation({ summary: 'Get an AWS credential by ID' })
  @ApiResponse({ status: 200, description: 'Credential details' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-aws-rds-mysql:read")
  async getCredential(@Request() req: any, @Param("id", ParseUUIDPipe) id: string) {
    return this.queryBus.execute(new GetCredentialByIdQuery(id, this.getOrgId(req)));
  }

  @Post("credentials")
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create AWS credentials for RDS MySQL monitoring' })
  @ApiResponse({ status: 201, description: 'Credential created' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-aws-rds-mysql:write")
  async createCredential(@Request() req: any, @Body() dto: CreateCredentialDto) {
    return this.commandBus.execute(new CreateCredentialCommand(
      this.getOrgId(req), dto.name, dto.credentialType, dto.accessKeyId, dto.secretAccessKey,
      dto.roleArn, dto.externalId, dto.region ?? "us-east-1", dto.workspaceId,
    ));
  }

  @Patch("credentials/:id")
  @ApiOperation({ summary: 'Update AWS credentials' })
  @ApiResponse({ status: 200, description: 'Credential updated' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-aws-rds-mysql:write")
  async updateCredential(@Request() req: any, @Param("id", ParseUUIDPipe) id: string, @Body() dto: UpdateCredentialDto) {
    return this.commandBus.execute(new UpdateCredentialCommand(id, this.getOrgId(req), dto.name, dto.secretAccessKey, dto.roleArn, dto.externalId, dto.region));
  }

  @Delete("credentials/:id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete AWS credentials' })
  @ApiResponse({ status: 204, description: 'Credential deleted' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-aws-rds-mysql:write")
  async deleteCredential(@Request() req: any, @Param("id", ParseUUIDPipe) id: string) {
    return this.commandBus.execute(new DeleteCredentialCommand(id, this.getOrgId(req)));
  }

  @Post("credentials/:id/validate")
  @ApiOperation({ summary: 'Validate AWS credentials against the AWS API' })
  @ApiResponse({ status: 200, description: 'Validation result' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-aws-rds-mysql:write")
  async validateCredential(@Request() req: any, @Param("id", ParseUUIDPipe) id: string) {
    return this.commandBus.execute(new ValidateCredentialCommand(id, this.getOrgId(req)));
  }

  // ── Instances ──────────────────────────────────────────────────────────

  @Get("instances")
  @ApiOperation({ summary: 'List monitored AWS RDS MySQL instances' })
  @ApiResponse({ status: 200, description: 'List of RDS MySQL instances' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-aws-rds-mysql:read")
  async listInstances(@Request() req: any, @Query("status") status?: string, @Query("engine") engine?: string, @Query("page") page?: string, @Query("limit") limit?: string) {
    return this.queryBus.execute(new GetInstancesQuery(this.getOrgId(req), status, engine, page ? Number(page) : undefined, limit ? Number(limit) : undefined));
  }

  @Get("instances/discover")
  @ApiOperation({ summary: 'Discover RDS MySQL instances from AWS using credentials' })
  @ApiResponse({ status: 200, description: 'Discovered RDS instances' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-aws-rds-mysql:read")
  async discoverInstances(@Request() req: any, @Query("credentialId") credentialId: string, @Query("engineFilter") engineFilter?: string) {
    return this.queryBus.execute(new DiscoverInstancesQuery(this.getOrgId(req), credentialId, engineFilter));
  }

  @Post("instances")
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Register an RDS MySQL instance for monitoring' })
  @ApiResponse({ status: 201, description: 'Instance registered' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-aws-rds-mysql:write")
  async registerInstance(@Request() req: any, @Body() dto: RegisterRdsMysqlInstanceDto) {
    return this.commandBus.execute(new RegisterInstanceCommand(this.getOrgId(req), dto.credentialId, dto.dbInstanceIdentifier, dto.displayName, dto.workspaceId));
  }

  @Get("instances/:id")
  @ApiOperation({ summary: 'Get an RDS MySQL instance by ID' })
  @ApiResponse({ status: 200, description: 'Instance details' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-aws-rds-mysql:read")
  async getInstance(@Request() req: any, @Param("id", ParseUUIDPipe) id: string) {
    return this.queryBus.execute(new GetInstanceByIdQuery(id, this.getOrgId(req)));
  }

  @Patch("instances/:id")
  @ApiOperation({ summary: 'Update an RDS MySQL instance configuration' })
  @ApiResponse({ status: 200, description: 'Instance updated' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-aws-rds-mysql:write")
  async updateInstance(@Request() req: any, @Param("id", ParseUUIDPipe) id: string, @Body() dto: UpdateRdsMysqlInstanceDto) {
    return this.commandBus.execute(new UpdateInstanceCommand(id, this.getOrgId(req), dto.displayName, dto.collectionEnabled, dto.agentConnectionId));
  }

  @Delete("instances/:id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Deregister an RDS MySQL instance from monitoring' })
  @ApiResponse({ status: 204, description: 'Instance removed' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-aws-rds-mysql:write")
  async deleteInstance(@Request() req: any, @Param("id", ParseUUIDPipe) id: string) {
    return this.commandBus.execute(new DeleteInstanceCommand(id, this.getOrgId(req)));
  }

  // ── Metrics / Queries / Events / PI ────────────────────────────────────

  @Get("instances/:id/metrics")
  @ApiOperation({ summary: 'Get time-series metrics for an RDS MySQL instance' })
  @ApiResponse({ status: 200, description: 'Metrics data' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-aws-rds-mysql:read")
  async getMetrics(@Request() req: any, @Param("id", ParseUUIDPipe) id: string, @Query() dto: QueryMetricsDto) {
    return this.queryBus.execute(new GetMetricsQuery(this.getOrgId(req), id, dto.metricNames, new Date(dto.start), new Date(dto.end), dto.step ?? "1m", dto.source));
  }

  @Get("instances/:id/queries")
  @ApiOperation({ summary: 'Get query analytics for an RDS MySQL instance' })
  @ApiResponse({ status: 200, description: 'Query data' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-aws-rds-mysql:read")
  async getQueries(@Request() req: any, @Param("id", ParseUUIDPipe) id: string, @Query() dto: QueryQueriesDto) {
    const end = dto.end ? new Date(dto.end) : new Date();
    const start = dto.start ? new Date(dto.start) : new Date(end.getTime() - 24 * 3600 * 1000);
    return this.queryBus.execute(new GetQueriesQuery(this.getOrgId(req), id, start, end, dto.page ? Number(dto.page) : undefined, dto.limit ? Number(dto.limit) : undefined));
  }

  @Get("instances/:id/slow-queries")
  @ApiOperation({ summary: 'Get slow query log for an RDS MySQL instance' })
  @ApiResponse({ status: 200, description: 'Slow query data' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-aws-rds-mysql:read")
  async getSlowQueries(@Request() req: any, @Param("id", ParseUUIDPipe) id: string, @Query() dto: QueryQueriesDto) {
    const end = dto.end ? new Date(dto.end) : new Date();
    const start = dto.start ? new Date(dto.start) : new Date(end.getTime() - 24 * 3600 * 1000);
    return this.queryBus.execute(new GetSlowQueriesQuery(this.getOrgId(req), id, start, end, undefined, dto.page ? Number(dto.page) : undefined, dto.limit ? Number(dto.limit) : undefined));
  }

  @Get("instances/:id/events")
  @ApiOperation({ summary: 'Get RDS events for a MySQL instance' })
  @ApiResponse({ status: 200, description: 'Event log' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-aws-rds-mysql:read")
  async getEvents(@Request() req: any, @Param("id", ParseUUIDPipe) id: string, @Query() dto: QueryEventsDto) {
    const end = dto.end ? new Date(dto.end) : new Date();
    const start = dto.start ? new Date(dto.start) : new Date(end.getTime() - 24 * 3600 * 1000);
    return this.queryBus.execute(new GetEventsQuery(this.getOrgId(req), id, start, end, dto.eventCategory, dto.page ? Number(dto.page) : undefined, dto.limit ? Number(dto.limit) : undefined));
  }

  @Get("instances/:id/performance-insights")
  @ApiOperation({ summary: 'Get Performance Insights data for an RDS MySQL instance' })
  @ApiResponse({ status: 200, description: 'Performance Insights data' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-aws-rds-mysql:read")
  async getPerformanceInsights(@Request() req: any, @Param("id", ParseUUIDPipe) id: string, @Query() dto: QueryPerformanceInsightsDto) {
    return this.queryBus.execute(new GetPerformanceInsightsQuery(this.getOrgId(req), id, new Date(dto.start), new Date(dto.end), dto.dimensionGroup));
  }

  @Get("instances/:id/replicas")
  @ApiOperation({ summary: 'Get read replicas for an RDS MySQL instance' })
  @ApiResponse({ status: 200, description: 'Read replica list' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-aws-rds-mysql:read")
  async getReplicas(@Request() req: any, @Param("id", ParseUUIDPipe) id: string) {
    return this.queryBus.execute(new GetReplicasQuery(id, this.getOrgId(req)));
  }

  @Get("health")
  @ApiOperation({ summary: 'Health check for AWS RDS MySQL monitoring module' })
  @ApiResponse({ status: 200, description: 'Module is healthy' })
  async health() {
    return { status: "ok", module: "db-aws-rds-mysql", timestamp: new Date().toISOString() };
  }
}
