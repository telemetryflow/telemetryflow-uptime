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
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse, ApiParam, ApiQuery } from "@nestjs/swagger";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import { CreateCockroachdbInstanceCommand } from "../../application/commands/create-cockroachdb-instance.command";
import { UpdateCockroachdbInstanceCommand } from "../../application/commands/update-cockroachdb-instance.command";
import { DeleteCockroachdbInstanceCommand } from "../../application/commands/delete-cockroachdb-instance.command";
import { GetCockroachdbInstanceByIdQuery } from "../../application/queries/get-cockroachdb-instance-by-id.query";
import { QueryCockroachdbInstancesQuery } from "../../application/queries/query-cockroachdb-instances.query";
import { QueryCockroachdbMetricsQuery } from "../../application/queries/query-cockroachdb-metrics.query";
import { QueryCockroachdbQueriesQuery } from "../../application/queries/query-cockroachdb-queries.query";
import { QueryCockroachdbQueryFingerprintQuery } from "../../application/queries/query-cockroachdb-query-fingerprint.query";
import { QueryCockroachdbContentionQuery } from "../../application/queries/query-cockroachdb-contention.query";
import { QueryCockroachdbRangeHeatmapQuery } from "../../application/queries/query-cockroachdb-range-heatmap.query";
import { CreateCockroachdbInstanceDto } from "../dto/create-instance.dto";
import { UpdateCockroachdbInstanceDto } from "../dto/update-instance.dto";
import { QueryCockroachdbInstancesDto } from "../dto/query-instances.dto";

@ApiTags("DB Monitoring - CockroachDB")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller("db-monitoring/cockroachdb")
export class CockroachdbMonitoringController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  private getOrgId(req: any): string {
    return resolveOrganizationId(req);
  }

  @Get("health")
  @ApiOperation({ summary: "Health check for CockroachDB monitoring module" })
  @ApiResponse({ status: 200, description: "Module is healthy" })
  @RequirePermissions("monitoring:db-cockroachdb:read")
  async health() {
    return {
      status: "ok",
      module: "db-cockroachdb",
      timestamp: new Date().toISOString(),
    };
  }

  @Get("instances")
  @ApiOperation({ summary: "List CockroachDB instances for the organization" })
  @ApiResponse({ status: 200, description: "Paginated list of CockroachDB instances" })
  @RequirePermissions("monitoring:db-cockroachdb:read")
  listInstances(@Request() req: any, @Query() dto: QueryCockroachdbInstancesDto) {
    return this.queryBus.execute(
      new QueryCockroachdbInstancesQuery(
        this.getOrgId(req),
        dto.page,
        dto.limit,
        dto.status,
        dto.sortBy,
        (dto.sortOrder as "ASC" | "DESC") || undefined,
      ),
    );
  }

  @Get("instances/:id")
  @ApiOperation({ summary: "Get a CockroachDB instance by ID" })
  @ApiParam({ name: "id", description: "CockroachDB instance UUID" })
  @ApiResponse({ status: 200, description: "CockroachDB instance details" })
  @ApiResponse({ status: 404, description: "Instance not found" })
  @RequirePermissions("monitoring:db-cockroachdb:read")
  getInstance(@Request() req: any, @Param("id", ParseUUIDPipe) id: string) {
    return this.queryBus.execute(
      new GetCockroachdbInstanceByIdQuery(id, this.getOrgId(req)),
    );
  }

  @Post("instances")
  @ApiOperation({ summary: "Register a new CockroachDB instance" })
  @ApiResponse({ status: 201, description: "Instance registered successfully" })
  @ApiResponse({ status: 400, description: "Invalid request body" })
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions("monitoring:db-cockroachdb:write")
  createInstance(@Request() req: any, @Body() dto: CreateCockroachdbInstanceDto) {
    return this.commandBus.execute(
      new CreateCockroachdbInstanceCommand(
        this.getOrgId(req),
        dto.name,
        dto.host,
        dto.sqlPort,
        dto.adminPort,
        dto.clusterId,
        dto.description,
        dto.metadata,
      ),
    );
  }

  @Put("instances/:id")
  @ApiOperation({ summary: "Update a CockroachDB instance configuration" })
  @ApiParam({ name: "id", description: "CockroachDB instance UUID" })
  @ApiResponse({ status: 200, description: "Instance updated successfully" })
  @ApiResponse({ status: 404, description: "Instance not found" })
  @RequirePermissions("monitoring:db-cockroachdb:write")
  updateInstance(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateCockroachdbInstanceDto,
  ) {
    return this.commandBus.execute(
      new UpdateCockroachdbInstanceCommand(
        id,
        this.getOrgId(req),
        dto.name,
        dto.host,
        dto.sqlPort,
        dto.adminPort,
        dto.clusterId,
        dto.description,
        dto.metadata,
      ),
    );
  }

  @Delete("instances/:id")
  @ApiOperation({ summary: "Deregister a CockroachDB instance" })
  @ApiParam({ name: "id", description: "CockroachDB instance UUID" })
  @ApiResponse({ status: 204, description: "Instance deleted successfully" })
  @ApiResponse({ status: 404, description: "Instance not found" })
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions("monitoring:db-cockroachdb:delete")
  deleteInstance(@Request() req: any, @Param("id", ParseUUIDPipe) id: string) {
    return this.commandBus.execute(
      new DeleteCockroachdbInstanceCommand(id, this.getOrgId(req)),
    );
  }

  @Get("instances/:id/metrics")
  @ApiOperation({ summary: "Query time-series metrics for a CockroachDB instance" })
  @ApiParam({ name: "id", description: "CockroachDB instance UUID" })
  @ApiQuery({ name: "metric_names", required: false, description: "Comma-separated metric names" })
  @ApiQuery({ name: "from", required: false, description: "Start time (ISO 8601)" })
  @ApiQuery({ name: "to", required: false, description: "End time (ISO 8601)" })
  @ApiQuery({ name: "step", required: false, description: "Time step (e.g. 1h, 1d)" })
  @ApiResponse({ status: 200, description: "Time-series metric data" })
  @RequirePermissions("monitoring:db-cockroachdb:read")
  getMetrics(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Query("metric_names") metricNames?: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
    @Query("step") step?: string,
  ) {
    const names = metricNames ? metricNames.split(",") : [];
    const fromTs = from ? new Date(from) : new Date(Date.now() - 3600_000);
    const toTs = to ? new Date(to) : new Date();
    const stepSec = step === "1h" ? 3600 : step === "1d" ? 86400 : 60;
    return this.queryBus.execute(
      new QueryCockroachdbMetricsQuery(
        id,
        this.getOrgId(req),
        names,
        fromTs,
        toTs,
        stepSec,
      ),
    );
  }

  @Get("instances/:id/queries")
  @ApiOperation({ summary: "Get top SQL statement fingerprints for a CockroachDB instance" })
  @ApiParam({ name: "id", description: "CockroachDB instance UUID" })
  @ApiQuery({ name: "from", required: false, description: "Start time (ISO 8601)" })
  @ApiQuery({ name: "to", required: false, description: "End time (ISO 8601)" })
  @ApiQuery({ name: "sort", required: false, description: "Sort column (latency|count|contention)" })
  @ApiQuery({ name: "limit", required: false, description: "Maximum number of results" })
  @ApiResponse({ status: 200, description: "Top SQL statement fingerprints" })
  @RequirePermissions("monitoring:db-cockroachdb:read")
  getQueries(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
    @Query("sort") sort?: string,
    @Query("limit") limit?: string,
  ) {
    const fromTs = from ? new Date(from) : new Date(Date.now() - 3600_000);
    const toTs = to ? new Date(to) : new Date();
    return this.queryBus.execute(
      new QueryCockroachdbQueriesQuery(
        id,
        this.getOrgId(req),
        fromTs,
        toTs,
        sort || "count",
        limit ? parseInt(limit, 10) : 50,
      ),
    );
  }

  @Get("instances/:id/queries/:fingerprint")
  @ApiOperation({ summary: "Get details for a specific SQL statement fingerprint" })
  @ApiParam({ name: "id", description: "CockroachDB instance UUID" })
  @ApiParam({ name: "fingerprint", description: "Statement fingerprint ID" })
  @ApiResponse({ status: 200, description: "Statement fingerprint details" })
  @ApiResponse({ status: 404, description: "Fingerprint not found" })
  @RequirePermissions("monitoring:db-cockroachdb:read")
  getQueryFingerprint(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Param("fingerprint") fingerprint: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ) {
    const fromTs = from ? new Date(from) : new Date(Date.now() - 3600_000);
    const toTs = to ? new Date(to) : new Date();
    return this.queryBus.execute(
      new QueryCockroachdbQueryFingerprintQuery(
        id,
        this.getOrgId(req),
        decodeURIComponent(fingerprint),
        fromTs,
        toTs,
      ),
    );
  }

  @Get("instances/:id/contention")
  @ApiOperation({ summary: "Get contention events for a CockroachDB instance" })
  @ApiParam({ name: "id", description: "CockroachDB instance UUID" })
  @ApiQuery({ name: "from", required: false, description: "Start time (ISO 8601)" })
  @ApiQuery({ name: "to", required: false, description: "End time (ISO 8601)" })
  @ApiResponse({ status: 200, description: "Contention event list" })
  @RequirePermissions("monitoring:db-cockroachdb:read")
  getContention(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ) {
    const fromTs = from ? new Date(from) : new Date(Date.now() - 3600_000);
    const toTs = to ? new Date(to) : new Date();
    return this.queryBus.execute(
      new QueryCockroachdbContentionQuery(id, this.getOrgId(req), fromTs, toTs),
    );
  }

  @Get("instances/:id/ranges/heatmap")
  @ApiOperation({ summary: "Get range distribution heatmap for a CockroachDB instance" })
  @ApiParam({ name: "id", description: "CockroachDB instance UUID" })
  @ApiResponse({ status: 200, description: "Range heatmap by database and node" })
  @RequirePermissions("monitoring:db-cockroachdb:read")
  getRangeHeatmap(@Request() req: any, @Param("id", ParseUUIDPipe) id: string) {
    return this.queryBus.execute(
      new QueryCockroachdbRangeHeatmapQuery(id, this.getOrgId(req)),
    );
  }

  @Get("overview")
  @ApiOperation({ summary: "Get organization-wide CockroachDB monitoring overview" })
  @ApiResponse({ status: 200, description: "Instance counts by health status" })
  @RequirePermissions("monitoring:db-cockroachdb:read")
  async getOverview(@Request() req: any) {
    const orgId = this.getOrgId(req);
    const result = await this.queryBus.execute(
      new QueryCockroachdbInstancesQuery(orgId, 1, 1000),
    );
    const instances = (result as any)?.instances ?? result ?? [];
    return {
      totalInstances: Array.isArray(instances) ? instances.length : 0,
      healthyInstances: Array.isArray(instances)
        ? instances.filter((i: any) => i.status === "healthy").length
        : 0,
      warningInstances: Array.isArray(instances)
        ? instances.filter((i: any) => i.status === "degraded").length
        : 0,
      criticalInstances: Array.isArray(instances)
        ? instances.filter((i: any) => i.status === "unreachable").length
        : 0,
      organizationId: orgId,
    };
  }
}
