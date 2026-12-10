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
  UseGuards,
  Req,
} from "@nestjs/common";
import { CommandBus, QueryBus } from "@nestjs/cqrs";
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
  ApiParam,
  ApiQuery,
} from "@nestjs/swagger";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import { RegisterInstanceCommand } from "../../application/commands/RegisterInstance.command";
import { UpdateInstanceCommand } from "../../application/commands/UpdateInstance.command";
import { DeregisterInstanceCommand } from "../../application/commands/DeregisterInstance.command";
import { GetInstanceQuery } from "../../application/queries/GetInstance.query";
import { ListInstancesQuery } from "../../application/queries/ListInstances.query";
import { GetInstanceMetricsQuery } from "../../application/queries/GetInstanceMetrics.query";
import { GetInstanceMetricsSummaryQuery } from "../../application/queries/GetInstanceMetricsSummary.query";
import { ListQueryDigestsQuery } from "../../application/queries/ListQueryDigests.query";
import { GetQueryDigestDetailQuery } from "../../application/queries/GetQueryDigestDetail.query";
import { GetSlowQueryLogQuery } from "../../application/queries/GetSlowQueryLog.query";
import { GetSchemaOverviewQuery } from "../../application/queries/GetSchemaOverview.query";
import { GetTableDetailsQuery } from "../../application/queries/GetTableDetails.query";
import { GetReplicationStatusQuery } from "../../application/queries/GetReplicationStatus.query";
import { GetInstanceStatsQuery } from "../../application/queries/GetInstanceStats.query";
import { RegisterInstanceRequestDto } from "../dto/RegisterInstanceRequest.dto";
import { UpdateInstanceRequestDto } from "../dto/UpdateInstanceRequest.dto";

@ApiTags("DB Monitoring - MySQL")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller("db-monitoring/mysql")
export class MySQLMonitoringController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  private getOrgId(req: any): string {
    return resolveOrganizationId(req);
  }

  @Get("instances")
  @ApiOperation({
    summary: "List MySQL/MariaDB/Percona instances",
    description:
      "Returns a paginated list of registered database instances scoped to the caller's organization. Supports optional filtering by status, type, and free-text search.",
  })
  @ApiQuery({ name: "status", required: false, description: "Filter by instance status" })
  @ApiQuery({ name: "type", required: false, description: "Filter by instance type (mysql, mariadb, percona)" })
  @ApiQuery({ name: "search", required: false, description: "Free-text search over name/displayName/host" })
  @ApiQuery({ name: "page", required: false, type: Number, description: "Page number (1-based)" })
  @ApiQuery({ name: "pageSize", required: false, type: Number, description: "Page size" })
  @ApiResponse({ status: 200, description: "Paginated list of instances" })
  @ApiResponse({ status: 400, description: "Bad request" })
  @RequirePermissions("monitoring:db-mysql:read")
  async listInstances(
    @Req() req: any,
    @Query("status") status?: string,
    @Query("type") type?: string,
    @Query("search") search?: string,
    @Query("page") page?: number,
    @Query("pageSize") pageSize?: number,
  ) {
    return this.queryBus.execute(
      new ListInstancesQuery(
        this.getOrgId(req),
        status,
        type,
        search,
        page ? +page : 1,
        pageSize ? +pageSize : 20,
      ),
    );
  }

  @Post("instances")
  @ApiOperation({
    summary: "Register a new database instance",
    description:
      "Registers a new MySQL/MariaDB/Percona instance for monitoring under the caller's organization. Validates connection parameters and persists the instance.",
  })
  @ApiResponse({ status: 201, description: "Instance registered" })
  @ApiResponse({ status: 400, description: "Bad request" })
  @RequirePermissions("monitoring:db-mysql:write")
  async registerInstance(
    @Req() req: any,
    @Body() dto: RegisterInstanceRequestDto,
  ) {
    const orgId = this.getOrgId(req);
    return this.commandBus.execute(
      new RegisterInstanceCommand(
        dto.name,
        dto.displayName,
        dto.type,
        dto.host,
        dto.port,
        dto.username,
        dto.password,
        dto.tlsEnabled ?? false,
        dto.databaseName,
        dto.tags ?? {},
        dto.collectionIntervalSeconds ?? 15,
        dto.queryAnalyticsEnabled ?? true,
        dto.schemaMonitoringEnabled ?? true,
        dto.includeDatabases ?? [],
        dto.excludeDatabases ?? [],
        orgId,
        undefined,
        undefined,
      ),
    );
  }

  @Get("instances/:id")
  @ApiOperation({
    summary: "Get instance details",
    description: "Returns the full configuration and metadata of a single registered instance by ID.",
  })
  @ApiParam({ name: "id", type: "string", description: "Instance UUID" })
  @ApiResponse({ status: 200, description: "Instance details" })
  @ApiResponse({ status: 404, description: "Instance not found" })
  @RequirePermissions("monitoring:db-mysql:read")
  async getInstance(@Req() req: any, @Param("id") id: string) {
    return this.queryBus.execute(new GetInstanceQuery(id, this.getOrgId(req)));
  }

  @Put("instances/:id")
  @ApiOperation({
    summary: "Update instance configuration",
    description: "Updates the configuration of an existing registered instance. Supports partial updates.",
  })
  @ApiParam({ name: "id", type: "string", description: "Instance UUID" })
  @ApiResponse({ status: 200, description: "Instance updated" })
  @ApiResponse({ status: 400, description: "Bad request" })
  @ApiResponse({ status: 404, description: "Instance not found" })
  @RequirePermissions("monitoring:db-mysql:write")
  async updateInstance(
    @Req() req: any,
    @Param("id") id: string,
    @Body() dto: UpdateInstanceRequestDto,
  ) {
    const orgId = this.getOrgId(req);
    return this.commandBus.execute(
      new UpdateInstanceCommand(
        id,
        orgId,
        dto.name,
        dto.displayName,
        dto.host,
        dto.port,
        dto.username,
        dto.password,
        dto.tlsEnabled,
        dto.databaseName,
        dto.tags,
        dto.collectionIntervalSeconds,
        dto.queryAnalyticsEnabled,
        dto.schemaMonitoringEnabled,
        dto.includeDatabases,
        dto.excludeDatabases,
      ),
    );
  }

  @Delete("instances/:id")
  @ApiOperation({
    summary: "Deregister instance",
    description: "Soft-deletes a registered instance and halts further metric collection.",
  })
  @ApiParam({ name: "id", type: "string", description: "Instance UUID" })
  @ApiResponse({ status: 200, description: "Instance deregistered" })
  @ApiResponse({ status: 404, description: "Instance not found" })
  @RequirePermissions("monitoring:db-mysql:delete")
  async deregisterInstance(@Req() req: any, @Param("id") id: string) {
    return this.commandBus.execute(
      new DeregisterInstanceCommand(id, this.getOrgId(req)),
    );
  }

  @Get("instances/:id/metrics")
  @ApiOperation({
    summary: "Get instance time-series metrics",
    description: "Returns time-series metric datapoints for the instance within the requested time range.",
  })
  @ApiParam({ name: "id", type: "string", description: "Instance UUID" })
  @ApiQuery({ name: "metricNames", required: true, description: "Comma-separated metric names to query" })
  @ApiQuery({ name: "from", required: true, description: "Start time (ISO 8601)" })
  @ApiQuery({ name: "to", required: true, description: "End time (ISO 8601)" })
  @ApiQuery({ name: "step", required: false, description: "Aggregation step (e.g. 60s)" })
  @ApiQuery({ name: "timezone", required: false, description: "Timezone (IANA)" })
  @ApiResponse({ status: 200, description: "Time-series metric data" })
  @ApiResponse({ status: 400, description: "Bad request" })
  @ApiResponse({ status: 404, description: "Instance not found" })
  @RequirePermissions("monitoring:db-mysql:read")
  async getMetrics(
    @Req() req: any,
    @Param("id") id: string,
    @Query("metricNames") metricNames: string,
    @Query("from") from: string,
    @Query("to") to: string,
    @Query("step") step: string = "60s",
    @Query("timezone") timezone?: string,
  ) {
    return this.queryBus.execute(
      new GetInstanceMetricsQuery(
        id,
        metricNames?.split(",") ?? [],
        from,
        to,
        step,
        timezone,
        this.getOrgId(req),
      ),
    );
  }

  @Get("instances/:id/metrics/summary")
  @ApiOperation({
    summary: "Get instance metrics summary",
    description: "Returns an aggregated metrics summary (averages, peaks) for the instance.",
  })
  @ApiParam({ name: "id", type: "string", description: "Instance UUID" })
  @ApiResponse({ status: 200, description: "Metrics summary" })
  @ApiResponse({ status: 404, description: "Instance not found" })
  @RequirePermissions("monitoring:db-mysql:read")
  async getMetricsSummary(@Req() req: any, @Param("id") id: string) {
    return this.queryBus.execute(
      new GetInstanceMetricsSummaryQuery(id, this.getOrgId(req)),
    );
  }

  @Get("instances/:id/queries")
  @ApiOperation({
    summary: "List query digests",
    description: "Returns aggregated query digest statistics (performance_schema / performance insights) within the requested time range.",
  })
  @ApiParam({ name: "id", type: "string", description: "Instance UUID" })
  @ApiQuery({ name: "from", required: true, description: "Start time (ISO 8601)" })
  @ApiQuery({ name: "to", required: true, description: "End time (ISO 8601)" })
  @ApiQuery({ name: "sort", required: false, description: "Sort field (e.g. avg_time)" })
  @ApiQuery({ name: "order", required: false, enum: ["asc", "desc"] })
  @ApiQuery({ name: "schema", required: false, description: "Filter by schema name" })
  @ApiQuery({ name: "page", required: false, type: Number, description: "Page number" })
  @ApiQuery({ name: "pageSize", required: false, type: Number, description: "Page size" })
  @ApiResponse({ status: 200, description: "Query digests" })
  @ApiResponse({ status: 400, description: "Bad request" })
  @ApiResponse({ status: 404, description: "Instance not found" })
  @RequirePermissions("monitoring:db-mysql:read")
  async listQueryDigests(
    @Req() req: any,
    @Param("id") id: string,
    @Query("from") from: string,
    @Query("to") to: string,
    @Query("sort") sort: string = "avg_time",
    @Query("order") order: string = "desc",
    @Query("schema") schema?: string,
    @Query("page") page?: number,
    @Query("pageSize") pageSize?: number,
  ) {
    return this.queryBus.execute(
      new ListQueryDigestsQuery(
        id,
        from,
        to,
        sort,
        order,
        schema,
        page ? +page : 1,
        pageSize ? +pageSize : 20,
        this.getOrgId(req),
      ),
    );
  }

  @Get("instances/:id/queries/:digest")
  @ApiOperation({
    summary: "Get query digest detail",
    description: "Returns detailed statistics and examples for a specific query digest.",
  })
  @ApiParam({ name: "id", type: "string", description: "Instance UUID" })
  @ApiParam({ name: "digest", type: "string", description: "Query digest identifier" })
  @ApiQuery({ name: "from", required: true, description: "Start time (ISO 8601)" })
  @ApiQuery({ name: "to", required: true, description: "End time (ISO 8601)" })
  @ApiResponse({ status: 200, description: "Query digest detail" })
  @ApiResponse({ status: 400, description: "Bad request" })
  @ApiResponse({ status: 404, description: "Query digest not found" })
  @RequirePermissions("monitoring:db-mysql:read")
  async getQueryDigestDetail(
    @Req() req: any,
    @Param("id") id: string,
    @Param("digest") digest: string,
    @Query("from") from: string,
    @Query("to") to: string,
  ) {
    return this.queryBus.execute(
      new GetQueryDigestDetailQuery(id, digest, from, to, this.getOrgId(req)),
    );
  }

  @Get("instances/:id/slow-queries")
  @ApiOperation({
    summary: "Get slow queries",
    description: "Returns slow query log entries within the requested time range, optionally filtered by a duration threshold.",
  })
  @ApiParam({ name: "id", type: "string", description: "Instance UUID" })
  @ApiQuery({ name: "from", required: true, description: "Start time (ISO 8601)" })
  @ApiQuery({ name: "to", required: true, description: "End time (ISO 8601)" })
  @ApiQuery({ name: "threshold", required: false, type: Number, description: "Minimum duration threshold in milliseconds" })
  @ApiResponse({ status: 200, description: "Slow query log entries" })
  @ApiResponse({ status: 400, description: "Bad request" })
  @ApiResponse({ status: 404, description: "Instance not found" })
  @RequirePermissions("monitoring:db-mysql:read")
  async getSlowQueries(
    @Req() req: any,
    @Param("id") id: string,
    @Query("from") from: string,
    @Query("to") to: string,
    @Query("threshold") threshold?: number,
  ) {
    return this.queryBus.execute(
      new GetSlowQueryLogQuery(id, from, to, threshold, this.getOrgId(req)),
    );
  }

  @Get("instances/:id/schema")
  @ApiOperation({
    summary: "Get schema overview",
    description: "Returns an overview of databases and tables for the instance.",
  })
  @ApiParam({ name: "id", type: "string", description: "Instance UUID" })
  @ApiResponse({ status: 200, description: "Schema overview" })
  @ApiResponse({ status: 404, description: "Instance not found" })
  @RequirePermissions("monitoring:db-mysql:read")
  async getSchemaOverview(@Req() req: any, @Param("id") id: string) {
    return this.queryBus.execute(
      new GetSchemaOverviewQuery(id, this.getOrgId(req)),
    );
  }

  @Get("instances/:id/schema/:database/:table")
  @ApiOperation({
    summary: "Get table details",
    description: "Returns column, index, and row-count details for a specific table within a specific database.",
  })
  @ApiParam({ name: "id", type: "string", description: "Instance UUID" })
  @ApiParam({ name: "database", type: "string", description: "Database name" })
  @ApiParam({ name: "table", type: "string", description: "Table name" })
  @ApiResponse({ status: 200, description: "Table details" })
  @ApiResponse({ status: 400, description: "Bad request" })
  @ApiResponse({ status: 404, description: "Table not found" })
  @RequirePermissions("monitoring:db-mysql:read")
  async getTableDetails(
    @Req() req: any,
    @Param("id") id: string,
    @Param("database") database: string,
    @Param("table") table: string,
  ) {
    return this.queryBus.execute(
      new GetTableDetailsQuery(id, database, table, this.getOrgId(req)),
    );
  }

  @Get("instances/:id/replication")
  @ApiOperation({
    summary: "Get replication status",
    description: "Returns the current replication status (primary/replica) for the instance.",
  })
  @ApiParam({ name: "id", type: "string", description: "Instance UUID" })
  @ApiResponse({ status: 200, description: "Replication status" })
  @ApiResponse({ status: 404, description: "Instance not found" })
  @RequirePermissions("monitoring:db-mysql:read")
  async getReplicationStatus(@Req() req: any, @Param("id") id: string) {
    return this.queryBus.execute(
      new GetReplicationStatusQuery(id, this.getOrgId(req)),
    );
  }

  @Get("stats")
  @ApiOperation({
    summary: "Get aggregate instance stats",
    description: "Returns aggregate statistics across all instances owned by the caller's organization.",
  })
  @ApiResponse({ status: 200, description: "Aggregate instance stats" })
  @RequirePermissions("monitoring:db-mysql:read")
  async getStats(@Req() req: any) {
    return this.queryBus.execute(new GetInstanceStatsQuery(this.getOrgId(req)));
  }
}
