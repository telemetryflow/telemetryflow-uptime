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
import { RegisterTsdbInstanceCommand } from "../../application/commands/RegisterTsdbInstance.command";
import { UpdateTsdbInstanceCommand } from "../../application/commands/UpdateTsdbInstance.command";
import { DeregisterTsdbInstanceCommand } from "../../application/commands/DeregisterTsdbInstance.command";
import { SyncTsdbMetricsCommand } from "../../application/commands/SyncTsdbMetrics.command";
import { GetTsdbInstanceQuery } from "../../application/queries/GetTsdbInstance.query";
import { ListTsdbInstancesQuery } from "../../application/queries/ListTsdbInstances.query";
import { GetTsdbInstanceMetricsQuery } from "../../application/queries/GetTsdbInstanceMetrics.query";
import { ListHypertablesQuery } from "../../application/queries/ListHypertables.query";
import { GetHypertableChunksQuery } from "../../application/queries/GetHypertableChunks.query";
import { ListContinuousAggregatesQuery } from "../../application/queries/ListContinuousAggregates.query";
import { GetCompressionStatsQuery } from "../../application/queries/GetCompressionStats.query";
import { GetRetentionPoliciesQuery } from "../../application/queries/GetRetentionPolicies.query";
import { ListJobsQuery } from "../../application/queries/ListJobs.query";
import { GetJobHistoryQuery } from "../../application/queries/GetJobHistory.query";
import { GetDataNodesQuery } from "../../application/queries/GetDataNodes.query";
import { GetTsdbStatsQuery } from "../../application/queries/GetTsdbStats.query";
import { CreateTsdbInstanceDto } from "../dto/create-instance.dto";
import { UpdateTsdbInstanceDto } from "../dto/update-instance.dto";
import { QueryTsdbInstancesDto } from "../dto/query-instances.dto";

@ApiTags("DB Monitoring - TimescaleDB")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller("db-monitoring/timescaledb")
export class TimescaledbMonitoringController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  private getOrgId(req: any): string {
    return resolveOrganizationId(req);
  }

  // ---------------------------------------------------------------------------
  // Overview / Stats
  // ---------------------------------------------------------------------------

  @Get("health")
  @ApiOperation({ summary: "Health check for TimescaleDB monitoring module" })
  @ApiResponse({ status: 200, description: "Module is healthy" })
  health() {
    return { status: "ok", module: "db-timescaledb", timestamp: new Date().toISOString() };
  }

  @Get("overview")
  @ApiOperation({ summary: "Get organization-wide TimescaleDB monitoring overview" })
  @ApiResponse({ status: 200, description: "Aggregate stats across all TimescaleDB instances" })
  @RequirePermissions("monitoring:db-timescaledb:read")
  getOverview(@Request() req: any) {
    return this.queryBus.execute(new GetTsdbStatsQuery(this.getOrgId(req)));
  }

  // ---------------------------------------------------------------------------
  // Instance CRUD
  // ---------------------------------------------------------------------------

  @Get("instances")
  @ApiOperation({ summary: "List TimescaleDB instances for the organization" })
  @ApiResponse({ status: 200, description: "Paginated list of TimescaleDB instances" })
  @RequirePermissions("monitoring:db-timescaledb:read")
  listInstances(@Request() req: any, @Query() dto: QueryTsdbInstancesDto) {
    return this.queryBus.execute(
      new ListTsdbInstancesQuery(
        this.getOrgId(req),
        dto.page,
        dto.limit,
        dto.status,
        dto.search,
        dto.sortBy,
        dto.sortOrder,
      ),
    );
  }

  @Get("instances/:id")
  @ApiOperation({ summary: "Get a TimescaleDB instance by ID" })
  @ApiParam({ name: "id", description: "TimescaleDB instance UUID" })
  @ApiResponse({ status: 200, description: "TimescaleDB instance details" })
  @ApiResponse({ status: 404, description: "Instance not found" })
  @RequirePermissions("monitoring:db-timescaledb:read")
  getInstance(@Request() req: any, @Param("id", ParseUUIDPipe) id: string) {
    return this.queryBus.execute(new GetTsdbInstanceQuery(id, this.getOrgId(req)));
  }

  @Post("instances")
  @ApiOperation({ summary: "Register a new TimescaleDB instance" })
  @ApiResponse({ status: 201, description: "Instance registered successfully" })
  @ApiResponse({ status: 400, description: "Invalid request body" })
  @RequirePermissions("monitoring:db-timescaledb:write")
  @HttpCode(HttpStatus.CREATED)
  createInstance(@Request() req: any, @Body() dto: CreateTsdbInstanceDto) {
    return this.commandBus.execute(
      new RegisterTsdbInstanceCommand(
        this.getOrgId(req),
        dto.name,
        dto.host,
        dto.port ?? 5432,
        dto.databaseName,
        dto.pgVersion,
        dto.tsdbVersion,
        dto.isDistributed,
        dto.tags,
      ),
    );
  }

  @Put("instances/:id")
  @ApiOperation({ summary: "Update a TimescaleDB instance configuration" })
  @ApiParam({ name: "id", description: "TimescaleDB instance UUID" })
  @ApiResponse({ status: 200, description: "Instance updated successfully" })
  @ApiResponse({ status: 404, description: "Instance not found" })
  @RequirePermissions("monitoring:db-timescaledb:write")
  updateInstance(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateTsdbInstanceDto,
  ) {
    return this.commandBus.execute(
      new UpdateTsdbInstanceCommand(
        id,
        this.getOrgId(req),
        dto.name,
        dto.host,
        dto.port,
        dto.databaseName,
        dto.pgVersion,
        dto.tsdbVersion,
        dto.isDistributed,
        dto.tags,
      ),
    );
  }

  @Delete("instances/:id")
  @ApiOperation({ summary: "Deregister a TimescaleDB instance" })
  @ApiParam({ name: "id", description: "TimescaleDB instance UUID" })
  @ApiResponse({ status: 204, description: "Instance deleted successfully" })
  @ApiResponse({ status: 404, description: "Instance not found" })
  @RequirePermissions("monitoring:db-timescaledb:delete")
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteInstance(@Request() req: any, @Param("id", ParseUUIDPipe) id: string) {
    return this.commandBus.execute(
      new DeregisterTsdbInstanceCommand(id, this.getOrgId(req)),
    );
  }

  // ---------------------------------------------------------------------------
  // Time-series Metrics
  // ---------------------------------------------------------------------------

  @Get("instances/:id/metrics")
  @ApiOperation({ summary: "Query time-series metrics for a TimescaleDB instance" })
  @ApiParam({ name: "id", description: "TimescaleDB instance UUID" })
  @ApiQuery({ name: "metric_names", required: false, description: "Comma-separated metric names" })
  @ApiQuery({ name: "from", required: false, description: "Start time (ISO 8601)" })
  @ApiQuery({ name: "to", required: false, description: "End time (ISO 8601)" })
  @ApiQuery({ name: "step", required: false, description: "Time step (e.g. 1h, 1d)" })
  @ApiResponse({ status: 200, description: "Time-series metric data" })
  @RequirePermissions("monitoring:db-timescaledb:read")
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
      new GetTsdbInstanceMetricsQuery(id, this.getOrgId(req), names, fromTs, toTs, stepSec),
    );
  }

  // ---------------------------------------------------------------------------
  // Agent Metrics Ingestion
  // ---------------------------------------------------------------------------

  @Post("instances/:id/metrics")
  @ApiOperation({ summary: "Ingest metrics for a TimescaleDB instance from the agent" })
  @ApiParam({ name: "id", description: "TimescaleDB instance UUID" })
  @ApiResponse({ status: 202, description: "Metrics accepted for processing" })
  @RequirePermissions("monitoring:db-timescaledb:write")
  @HttpCode(HttpStatus.ACCEPTED)
  syncMetrics(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: { metrics: Array<{ metricName: string; metricValue: number; metricType: string; timestamp: string }> },
  ) {
    return this.commandBus.execute(
      new SyncTsdbMetricsCommand(id, this.getOrgId(req), body.metrics),
    );
  }

  // ---------------------------------------------------------------------------
  // Hypertables & Chunks
  // ---------------------------------------------------------------------------

  @Get("instances/:id/hypertables")
  @ApiOperation({ summary: "List hypertables for a TimescaleDB instance" })
  @ApiParam({ name: "id", description: "TimescaleDB instance UUID" })
  @ApiResponse({ status: 200, description: "List of hypertables with metadata" })
  @RequirePermissions("monitoring:db-timescaledb:read")
  getHypertables(@Request() req: any, @Param("id", ParseUUIDPipe) id: string) {
    return this.queryBus.execute(new ListHypertablesQuery(id, this.getOrgId(req)));
  }

  @Get("instances/:id/chunks")
  @ApiOperation({ summary: "Get chunk details for a hypertable in a TimescaleDB instance" })
  @ApiParam({ name: "id", description: "TimescaleDB instance UUID" })
  @ApiQuery({ name: "hypertable", required: false, description: "Filter by hypertable name" })
  @ApiResponse({ status: 200, description: "Chunk list with size and compression info" })
  @RequirePermissions("monitoring:db-timescaledb:read")
  getChunks(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Query("hypertable") hypertable?: string,
  ) {
    return this.queryBus.execute(
      new GetHypertableChunksQuery(id, this.getOrgId(req), hypertable),
    );
  }

  // ---------------------------------------------------------------------------
  // Continuous Aggregates
  // ---------------------------------------------------------------------------

  @Get("instances/:id/caggs")
  @ApiOperation({ summary: "List continuous aggregates for a TimescaleDB instance" })
  @ApiParam({ name: "id", description: "TimescaleDB instance UUID" })
  @ApiResponse({ status: 200, description: "Continuous aggregate views and refresh policies" })
  @RequirePermissions("monitoring:db-timescaledb:read")
  getContinuousAggregates(@Request() req: any, @Param("id", ParseUUIDPipe) id: string) {
    return this.queryBus.execute(new ListContinuousAggregatesQuery(id, this.getOrgId(req)));
  }

  // ---------------------------------------------------------------------------
  // Compression
  // ---------------------------------------------------------------------------

  @Get("instances/:id/compression")
  @ApiOperation({ summary: "Get compression statistics for a TimescaleDB instance" })
  @ApiParam({ name: "id", description: "TimescaleDB instance UUID" })
  @ApiResponse({ status: 200, description: "Compression ratios and savings per hypertable" })
  @RequirePermissions("monitoring:db-timescaledb:read")
  getCompressionStats(@Request() req: any, @Param("id", ParseUUIDPipe) id: string) {
    return this.queryBus.execute(new GetCompressionStatsQuery(id, this.getOrgId(req)));
  }

  // ---------------------------------------------------------------------------
  // Retention Policies
  // ---------------------------------------------------------------------------

  @Get("instances/:id/retention")
  @ApiOperation({ summary: "Get data retention policies for a TimescaleDB instance" })
  @ApiParam({ name: "id", description: "TimescaleDB instance UUID" })
  @ApiResponse({ status: 200, description: "Retention policies per hypertable" })
  @RequirePermissions("monitoring:db-timescaledb:read")
  getRetentionPolicies(@Request() req: any, @Param("id", ParseUUIDPipe) id: string) {
    return this.queryBus.execute(new GetRetentionPoliciesQuery(id, this.getOrgId(req)));
  }

  // ---------------------------------------------------------------------------
  // Background Jobs
  // ---------------------------------------------------------------------------

  @Get("instances/:id/jobs")
  @ApiOperation({ summary: "List background jobs for a TimescaleDB instance" })
  @ApiParam({ name: "id", description: "TimescaleDB instance UUID" })
  @ApiResponse({ status: 200, description: "Background job list with status" })
  @RequirePermissions("monitoring:db-timescaledb:read")
  getJobs(@Request() req: any, @Param("id", ParseUUIDPipe) id: string) {
    return this.queryBus.execute(new ListJobsQuery(id, this.getOrgId(req)));
  }

  @Get("instances/:id/jobs/history")
  @ApiOperation({ summary: "Get job execution history for a TimescaleDB instance" })
  @ApiParam({ name: "id", description: "TimescaleDB instance UUID" })
  @ApiQuery({ name: "job_name", required: false, description: "Filter by job name" })
  @ApiQuery({ name: "limit", required: false, description: "Maximum number of records" })
  @ApiResponse({ status: 200, description: "Job execution history with success/failure counts" })
  @RequirePermissions("monitoring:db-timescaledb:read")
  getJobHistory(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Query("job_name") jobName?: string,
    @Query("limit") limit?: string,
  ) {
    return this.queryBus.execute(
      new GetJobHistoryQuery(id, this.getOrgId(req), jobName, limit ? parseInt(limit, 10) : 100),
    );
  }

  // ---------------------------------------------------------------------------
  // Data Nodes (distributed TimescaleDB)
  // ---------------------------------------------------------------------------

  @Get("instances/:id/data-nodes")
  @ApiOperation({ summary: "Get data nodes for a distributed TimescaleDB instance" })
  @ApiParam({ name: "id", description: "TimescaleDB instance UUID" })
  @ApiResponse({ status: 200, description: "Data nodes list with status for distributed deployments" })
  @RequirePermissions("monitoring:db-timescaledb:read")
  getDataNodes(@Request() req: any, @Param("id", ParseUUIDPipe) id: string) {
    return this.queryBus.execute(new GetDataNodesQuery(id, this.getOrgId(req)));
  }
}
