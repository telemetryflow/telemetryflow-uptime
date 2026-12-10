import { resolveOrganizationId } from "@/shared/utils/org-resolver";
import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Query,
  Body,
  Request,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
  UseGuards,
} from "@nestjs/common";
import { CommandBus, QueryBus } from "@nestjs/cqrs";
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiQuery,
} from "@nestjs/swagger";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import {
  RegisterMssqlInstanceCommand,
  UpdateMssqlInstanceCommand,
  DeregisterMssqlInstanceCommand,
  TestMssqlConnectionCommand,
  CreateMonitoringRuleCommand,
  UpdateMonitoringRuleCommand,
  DeleteMonitoringRuleCommand,
} from "../../application/commands/index";
import {
  GetMssqlInstanceQuery,
  ListMssqlInstancesQuery,
  GetMssqlInstanceMetricsQuery,
  GetMssqlInstanceMetricsSummaryQuery,
  ListMssqlQueryStatsQuery,
  GetMssqlQueryDetailQuery,
  GetMssqlWaitStatsQuery,
  GetMssqlWaitStatsTrendQuery,
  GetMssqlInstanceStatsQuery,
  ListMonitoringRulesQuery,
} from "../../application/queries/index";
import {
  RegisterMssqlInstanceDto,
  UpdateMssqlInstanceDto,
  ListMssqlInstancesQueryDto,
  GetMetricsQueryDto,
  ListQueryStatsQueryDto,
  GetWaitStatsQueryDto,
  CreateMonitoringRuleDto,
  UpdateMonitoringRuleDto,
} from "../dto/index";

@ApiTags("DB Monitoring - MSSQL")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller("db-monitoring/mssql")
export class MssqlMonitoringController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  private getOrgId(req: any): string {
    return resolveOrganizationId(req);
  }

  // -------------------------------------------------------------------------
  // Health
  // -------------------------------------------------------------------------

  @Get("health")
  @ApiOperation({
    summary: "Module health check",
    description: "Returns the current health status of the MSSQL monitoring module.",
  })
  @ApiResponse({ status: 200, description: "Module is healthy." })
  async health() {
    return { status: "ok", module: "db-mssql", timestamp: new Date().toISOString() };
  }

  // -------------------------------------------------------------------------
  // Stats / Overview
  // -------------------------------------------------------------------------

  @Get("stats")
  @RequirePermissions("monitoring:db-mssql:read")
  @ApiOperation({
    summary: "Get MSSQL monitoring overview stats",
    description: "Retrieves aggregated monitoring statistics across all MSSQL instances in the organization.",
  })
  @ApiResponse({ status: 200, description: "Aggregated overview statistics." })
  async getStats(@Request() req: any) {
    return this.queryBus.execute(new GetMssqlInstanceStatsQuery(this.getOrgId(req)));
  }

  // -------------------------------------------------------------------------
  // Instances CRUD
  // -------------------------------------------------------------------------

  @Get("instances")
  @RequirePermissions("monitoring:db-mssql:read")
  @ApiOperation({
    summary: "List MSSQL instances",
    description: "Returns a paginated list of registered MSSQL instances with optional filters for status, edition, and free-text search.",
  })
  @ApiQuery({ name: "page", required: false, type: Number, description: "Page number for pagination" })
  @ApiQuery({ name: "pageSize", required: false, type: Number, description: "Number of items per page" })
  @ApiQuery({ name: "status", required: false, type: String, description: "Filter by instance status" })
  @ApiQuery({ name: "edition", required: false, type: String, description: "Filter by SQL Server edition" })
  @ApiQuery({ name: "search", required: false, type: String, description: "Free-text search term" })
  @ApiResponse({ status: 200, description: "Paginated list of MSSQL instances." })
  @ApiResponse({ status: 400, description: "Invalid query parameters." })
  async listInstances(@Request() req: any, @Query() dto: ListMssqlInstancesQueryDto) {
    return this.queryBus.execute(
      new ListMssqlInstancesQuery(
        this.getOrgId(req),
        dto.page ? +dto.page : undefined,
        dto.pageSize ? +dto.pageSize : undefined,
        dto.status,
        dto.edition,
        dto.search,
        dto.sortBy,
        dto.sortOrder as any,
      ),
    );
  }

  @Get("instances/:id")
  @RequirePermissions("monitoring:db-mssql:read")
  @ApiOperation({
    summary: "Get MSSQL instance details",
    description: "Retrieves full details of a single MSSQL instance by its UUID.",
  })
  @ApiParam({ name: "id", type: "string", description: "MSSQL instance UUID" })
  @ApiResponse({ status: 200, description: "Instance details." })
  @ApiResponse({ status: 400, description: "Invalid instance UUID format." })
  @ApiResponse({ status: 404, description: "Instance not found." })
  async getInstance(@Request() req: any, @Param("id", ParseUUIDPipe) id: string) {
    return this.queryBus.execute(new GetMssqlInstanceQuery(id, this.getOrgId(req)));
  }

  @Post("instances")
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions("monitoring:db-mssql:write")
  @ApiOperation({
    summary: "Register a new MSSQL instance",
    description: "Registers a new MSSQL instance for monitoring with connection and collection configuration.",
  })
  @ApiResponse({ status: 201, description: "Instance registered successfully." })
  @ApiResponse({ status: 400, description: "Validation error in request body." })
  async registerInstance(@Request() req: any, @Body() dto: RegisterMssqlInstanceDto) {
    return this.commandBus.execute(
      new RegisterMssqlInstanceCommand(
        this.getOrgId(req),
        dto.name,
        dto.host,
        dto.port || 1433,
        dto.instanceName,
        dto.authType,
        dto.username,
        dto.password,
        dto.domain,
        dto.databaseName,
        dto.encrypt,
        dto.trustServerCertificate,
        dto.tags,
        dto.collectionIntervalSeconds,
        dto.queryAnalyticsEnabled,
        dto.indexMonitoringEnabled,
        dto.agMonitoringEnabled,
        dto.includeDatabases,
        dto.excludeDatabases,
      ),
    );
  }

  @Put("instances/:id")
  @RequirePermissions("monitoring:db-mssql:write")
  @ApiOperation({
    summary: "Update an MSSQL instance",
    description: "Updates the configuration of an existing MSSQL instance.",
  })
  @ApiParam({ name: "id", type: "string", description: "MSSQL instance UUID" })
  @ApiResponse({ status: 200, description: "Instance updated successfully." })
  @ApiResponse({ status: 400, description: "Validation error in request body." })
  @ApiResponse({ status: 404, description: "Instance not found." })
  async updateInstance(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateMssqlInstanceDto,
  ) {
    return this.commandBus.execute(
      new UpdateMssqlInstanceCommand(
        id,
        this.getOrgId(req),
        dto.name,
        dto.displayName,
        dto.host,
        dto.port,
        dto.instanceName,
        dto.authType,
        dto.username,
        dto.password,
        dto.domain,
        dto.databaseName,
        dto.encrypt,
        dto.trustServerCertificate,
        dto.tags,
        dto.collectionIntervalSeconds,
        dto.queryAnalyticsEnabled,
        dto.indexMonitoringEnabled,
        dto.agMonitoringEnabled,
        dto.includeDatabases,
        dto.excludeDatabases,
      ),
    );
  }

  @Delete("instances/:id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions("monitoring:db-mssql:delete")
  @ApiOperation({
    summary: "Delete an MSSQL instance",
    description: "Deregisters (soft-deletes) an MSSQL instance from monitoring.",
  })
  @ApiParam({ name: "id", type: "string", description: "MSSQL instance UUID" })
  @ApiResponse({ status: 204, description: "Instance deleted successfully." })
  @ApiResponse({ status: 400, description: "Invalid instance UUID format." })
  @ApiResponse({ status: 404, description: "Instance not found." })
  async deleteInstance(@Request() req: any, @Param("id", ParseUUIDPipe) id: string) {
    return this.commandBus.execute(new DeregisterMssqlInstanceCommand(id, this.getOrgId(req)));
  }

  @Post("instances/:id/test")
  @RequirePermissions("monitoring:db-mssql:write")
  @ApiOperation({
    summary: "Test MSSQL instance connectivity",
    description: "Tests network and authentication connectivity to the specified MSSQL instance.",
  })
  @ApiParam({ name: "id", type: "string", description: "MSSQL instance UUID" })
  @ApiResponse({ status: 200, description: "Connection test result." })
  @ApiResponse({ status: 400, description: "Invalid instance UUID format." })
  @ApiResponse({ status: 404, description: "Instance not found." })
  async testConnection(@Request() req: any, @Param("id", ParseUUIDPipe) id: string) {
    return this.commandBus.execute(new TestMssqlConnectionCommand(id, this.getOrgId(req)));
  }

  // -------------------------------------------------------------------------
  // Instance metrics
  // -------------------------------------------------------------------------

  @Get("instances/:id/metrics")
  @RequirePermissions("monitoring:db-mssql:read")
  @ApiOperation({
    summary: "Get instance time-series metrics",
    description: "Retrieves time-series metric data for a specific MSSQL instance over a given time range.",
  })
  @ApiParam({ name: "id", type: "string", description: "MSSQL instance UUID" })
  @ApiQuery({ name: "metric_names", required: false, type: String, description: "Comma-separated list of metric names" })
  @ApiQuery({ name: "from", required: false, type: String, description: "Start time (ISO 8601)" })
  @ApiQuery({ name: "to", required: false, type: String, description: "End time (ISO 8601)" })
  @ApiQuery({ name: "step", required: false, type: String, description: "Aggregation step (e.g. 60, 1h, 1d)" })
  @ApiQuery({ name: "timezone", required: false, type: String, description: "Timezone (IANA)" })
  @ApiResponse({ status: 200, description: "Time-series metric data." })
  @ApiResponse({ status: 400, description: "Invalid query parameters." })
  @ApiResponse({ status: 404, description: "Instance not found." })
  async getMetrics(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Query() dto: GetMetricsQueryDto,
  ) {
    const names = dto.metric_names ? dto.metric_names.split(",") : [];
    const fromTs = dto.from ? new Date(dto.from) : new Date(Date.now() - 3600_000);
    const toTs = dto.to ? new Date(dto.to) : new Date();
    const stepSec = dto.step === "1h" ? 3600 : dto.step === "1d" ? 86400 : dto.step ? parseInt(dto.step, 10) : 60;
    return this.queryBus.execute(
      new GetMssqlInstanceMetricsQuery(id, this.getOrgId(req), names, fromTs, toTs, stepSec, dto.timezone),
    );
  }

  @Get("instances/:id/metrics/summary")
  @RequirePermissions("monitoring:db-mssql:read")
  @ApiOperation({
    summary: "Get instance metrics summary",
    description: "Retrieves a summary of the latest metric values for a specific MSSQL instance.",
  })
  @ApiParam({ name: "id", type: "string", description: "MSSQL instance UUID" })
  @ApiResponse({ status: 200, description: "Metrics summary." })
  @ApiResponse({ status: 400, description: "Invalid instance UUID format." })
  @ApiResponse({ status: 404, description: "Instance not found." })
  async getMetricsSummary(@Request() req: any, @Param("id", ParseUUIDPipe) id: string) {
    return this.queryBus.execute(
      new GetMssqlInstanceMetricsSummaryQuery(id, this.getOrgId(req)),
    );
  }

  // -------------------------------------------------------------------------
  // Query analytics
  // -------------------------------------------------------------------------

  @Get("instances/:id/queries")
  @RequirePermissions("monitoring:db-mssql:read")
  @ApiOperation({
    summary: "List query stats",
    description: "Returns query performance statistics (e.g. worker time, logical reads) for a specific MSSQL instance.",
  })
  @ApiParam({ name: "id", type: "string", description: "MSSQL instance UUID" })
  @ApiQuery({ name: "from", required: false, type: String, description: "Start time (ISO 8601)" })
  @ApiQuery({ name: "to", required: false, type: String, description: "End time (ISO 8601)" })
  @ApiQuery({ name: "sort", required: false, type: String, description: "Sort field" })
  @ApiQuery({ name: "database", required: false, type: String, description: "Filter by database name" })
  @ApiQuery({ name: "page", required: false, type: Number, description: "Page number" })
  @ApiQuery({ name: "pageSize", required: false, type: Number, description: "Page size" })
  @ApiResponse({ status: 200, description: "Query performance statistics." })
  @ApiResponse({ status: 400, description: "Invalid query parameters." })
  @ApiResponse({ status: 404, description: "Instance not found." })
  async listQueryStats(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Query() dto: ListQueryStatsQueryDto,
  ) {
    const fromTs = dto.from ? new Date(dto.from) : new Date(Date.now() - 3600_000);
    const toTs = dto.to ? new Date(dto.to) : new Date();
    return this.queryBus.execute(
      new ListMssqlQueryStatsQuery(
        id,
        this.getOrgId(req),
        fromTs,
        toTs,
        dto.sort || "total_worker_time",
        dto.database,
        dto.page ? +dto.page : undefined,
        dto.pageSize ? +dto.pageSize : undefined,
      ),
    );
  }

  @Get("instances/:id/queries/:queryHash")
  @RequirePermissions("monitoring:db-mssql:read")
  @ApiOperation({
    summary: "Get query detail with trend",
    description: "Retrieves detailed statistics and time-series trend for a specific query identified by its hash.",
  })
  @ApiParam({ name: "id", type: "string", description: "MSSQL instance UUID" })
  @ApiParam({ name: "queryHash", type: "string", description: "URL-encoded query hash" })
  @ApiQuery({ name: "from", required: false, type: String, description: "Start time (ISO 8601)" })
  @ApiQuery({ name: "to", required: false, type: String, description: "End time (ISO 8601)" })
  @ApiResponse({ status: 200, description: "Query detail with trend data." })
  @ApiResponse({ status: 400, description: "Invalid instance UUID format." })
  @ApiResponse({ status: 404, description: "Query or instance not found." })
  async getQueryDetail(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Param("queryHash") queryHash: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ) {
    const fromTs = from ? new Date(from) : new Date(Date.now() - 3600_000);
    const toTs = to ? new Date(to) : new Date();
    return this.queryBus.execute(
      new GetMssqlQueryDetailQuery(id, this.getOrgId(req), decodeURIComponent(queryHash), fromTs, toTs),
    );
  }

  // -------------------------------------------------------------------------
  // Wait stats
  // -------------------------------------------------------------------------

  @Get("instances/:id/waits")
  @RequirePermissions("monitoring:db-mssql:read")
  @ApiOperation({
    summary: "Get wait statistics",
    description: "Retrieves wait statistics aggregated by wait type for a specific MSSQL instance.",
  })
  @ApiParam({ name: "id", type: "string", description: "MSSQL instance UUID" })
  @ApiQuery({ name: "from", required: false, type: String, description: "Start time (ISO 8601)" })
  @ApiQuery({ name: "to", required: false, type: String, description: "End time (ISO 8601)" })
  @ApiQuery({ name: "categories", required: false, type: String, description: "Comma-separated wait categories to filter" })
  @ApiResponse({ status: 200, description: "Wait statistics data." })
  @ApiResponse({ status: 400, description: "Invalid query parameters." })
  @ApiResponse({ status: 404, description: "Instance not found." })
  async getWaitStats(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Query() dto: GetWaitStatsQueryDto,
  ) {
    const fromTs = dto.from ? new Date(dto.from) : new Date(Date.now() - 3600_000);
    const toTs = dto.to ? new Date(dto.to) : new Date();
    const categories = dto.categories ? dto.categories.split(",") : undefined;
    return this.queryBus.execute(
      new GetMssqlWaitStatsQuery(id, this.getOrgId(req), fromTs, toTs, categories),
    );
  }

  @Get("instances/:id/waits/trend")
  @RequirePermissions("monitoring:db-mssql:read")
  @ApiOperation({
    summary: "Get wait stats trend",
    description: "Retrieves the time-series trend of wait statistics for a specific MSSQL instance.",
  })
  @ApiParam({ name: "id", type: "string", description: "MSSQL instance UUID" })
  @ApiQuery({ name: "from", required: false, type: String, description: "Start time (ISO 8601)" })
  @ApiQuery({ name: "to", required: false, type: String, description: "End time (ISO 8601)" })
  @ApiQuery({ name: "categories", required: false, type: String, description: "Comma-separated wait categories to filter" })
  @ApiResponse({ status: 200, description: "Wait statistics trend data." })
  @ApiResponse({ status: 400, description: "Invalid query parameters." })
  @ApiResponse({ status: 404, description: "Instance not found." })
  async getWaitStatsTrend(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Query() dto: GetWaitStatsQueryDto,
  ) {
    const fromTs = dto.from ? new Date(dto.from) : new Date(Date.now() - 3600_000);
    const toTs = dto.to ? new Date(dto.to) : new Date();
    const categories = dto.categories ? dto.categories.split(",") : undefined;
    return this.queryBus.execute(
      new GetMssqlWaitStatsTrendQuery(id, this.getOrgId(req), fromTs, toTs, categories),
    );
  }

  // -------------------------------------------------------------------------
  // Monitoring rules
  // -------------------------------------------------------------------------

  @Get("instances/:id/rules")
  @RequirePermissions("monitoring:db-mssql:read")
  @ApiOperation({
    summary: "List monitoring rules for an instance",
    description: "Returns all alerting/monitoring rules configured for a specific MSSQL instance.",
  })
  @ApiParam({ name: "id", type: "string", description: "MSSQL instance UUID" })
  @ApiResponse({ status: 200, description: "List of monitoring rules." })
  @ApiResponse({ status: 400, description: "Invalid instance UUID format." })
  @ApiResponse({ status: 404, description: "Instance not found." })
  async listRules(@Request() req: any, @Param("id", ParseUUIDPipe) id: string) {
    return this.queryBus.execute(new ListMonitoringRulesQuery(id, this.getOrgId(req)));
  }

  @Post("instances/:id/rules")
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions("monitoring:db-mssql:write")
  @ApiOperation({
    summary: "Create a monitoring rule",
    description: "Creates a new alerting rule (metric threshold condition) for a specific MSSQL instance.",
  })
  @ApiParam({ name: "id", type: "string", description: "MSSQL instance UUID" })
  @ApiResponse({ status: 201, description: "Monitoring rule created successfully." })
  @ApiResponse({ status: 400, description: "Validation error in request body." })
  @ApiResponse({ status: 404, description: "Instance not found." })
  async createRule(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: CreateMonitoringRuleDto,
  ) {
    return this.commandBus.execute(
      new CreateMonitoringRuleCommand(
        id,
        this.getOrgId(req),
        dto.metricName,
        dto.operator,
        dto.threshold,
        dto.durationSeconds,
        dto.severity,
        dto.enabled,
        dto.notificationChannelIds,
        dto.cooldownSeconds,
      ),
    );
  }

  @Put("rules/:ruleId")
  @RequirePermissions("monitoring:db-mssql:write")
  @ApiOperation({
    summary: "Update a monitoring rule",
    description: "Updates the configuration of an existing monitoring rule.",
  })
  @ApiParam({ name: "ruleId", type: "string", description: "Monitoring rule UUID" })
  @ApiResponse({ status: 200, description: "Monitoring rule updated successfully." })
  @ApiResponse({ status: 400, description: "Validation error in request body." })
  @ApiResponse({ status: 404, description: "Rule not found." })
  async updateRule(
    @Request() req: any,
    @Param("ruleId", ParseUUIDPipe) ruleId: string,
    @Body() dto: UpdateMonitoringRuleDto,
  ) {
    return this.commandBus.execute(
      new UpdateMonitoringRuleCommand(
        ruleId,
        this.getOrgId(req),
        dto.metricName,
        dto.operator,
        dto.threshold,
        dto.durationSeconds,
        dto.severity,
        dto.enabled,
        dto.notificationChannelIds,
        dto.cooldownSeconds,
      ),
    );
  }

  @Delete("rules/:ruleId")
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions("monitoring:db-mssql:delete")
  @ApiOperation({
    summary: "Delete a monitoring rule",
    description: "Permanently deletes a monitoring rule by its UUID.",
  })
  @ApiParam({ name: "ruleId", type: "string", description: "Monitoring rule UUID" })
  @ApiResponse({ status: 204, description: "Rule deleted successfully." })
  @ApiResponse({ status: 400, description: "Invalid rule UUID format." })
  @ApiResponse({ status: 404, description: "Rule not found." })
  async deleteRule(@Request() req: any, @Param("ruleId", ParseUUIDPipe) ruleId: string) {
    return this.commandBus.execute(new DeleteMonitoringRuleCommand(ruleId, this.getOrgId(req)));
  }
}
