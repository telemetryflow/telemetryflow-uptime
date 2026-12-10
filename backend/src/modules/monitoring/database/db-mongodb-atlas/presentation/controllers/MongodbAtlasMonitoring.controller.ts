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
import {
  RegisterAtlasConnectionCommand,
  UpdateAtlasConnectionCommand,
  DeleteAtlasConnectionCommand,
  TestAtlasConnectionCommand,
  SyncAtlasClustersCommand,
} from "../../application/commands";
import {
  ListAtlasConnectionsQuery,
  GetAtlasConnectionQuery,
  GetClusterMetricsQuery,
  GetSlowQueriesQuery,
  GetAtlasAlertsQuery,
  GetBackupSnapshotsQuery,
  GetOverviewStatsQuery,
} from "../../application/queries";
import {
  RegisterConnectionDto,
  UpdateConnectionDto,
  QueryMetricsDto,
  QuerySlowQueriesDto,
  QueryAlertsDto,
  QuerySnapshotsDto,
  PaginationDto,
} from "../dto";

function getOrgId(req: any): string {
  return resolveOrganizationId(req);
}

function getWorkspaceId(req: any): string {
  return req?.user?.workspaceId || "";
}

@ApiTags("DB Monitoring - MongoDB Atlas")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller("db-monitoring/mongodb-atlas")
export class MongodbAtlasMonitoringController {
  constructor(private readonly commandBus: CommandBus, private readonly queryBus: QueryBus) {}

  // ── Health ────────────────────────────────────────────────────────────

  @Get("health")
  @ApiOperation({ summary: "Health check for MongoDB Atlas monitoring module" })
  @ApiResponse({ status: 200, description: "Module is healthy" })
  @RequirePermissions("monitoring:db-mongodb-atlas:read")
  async health() {
    return {
      status: "ok",
      module: "db-mongodb-atlas",
      timestamp: new Date().toISOString(),
    };
  }

  // ── Overview / Summary ────────────────────────────────────────────────

  @Get("overview")
  @ApiOperation({ summary: "Get organization-wide MongoDB Atlas monitoring overview" })
  @ApiResponse({ status: 200, description: "Aggregate cluster and connection stats" })
  @RequirePermissions("monitoring:db-mongodb-atlas:read")
  async getOverview(@Request() req: any) {
    return this.queryBus.execute(new GetOverviewStatsQuery(getOrgId(req)));
  }

  @Get("summary")
  @ApiOperation({ summary: "Get summary stats for MongoDB Atlas monitoring" })
  @ApiResponse({ status: 200, description: "Summary of Atlas clusters and connections" })
  @RequirePermissions("monitoring:db-mongodb-atlas:read")
  async getSummary(@Request() req: any) {
    return this.queryBus.execute(new GetOverviewStatsQuery(getOrgId(req)));
  }

  // ── Connections ───────────────────────────────────────────────────────

  @Get("connections")
  @ApiOperation({ summary: "List Atlas API connections for the organization" })
  @ApiResponse({ status: 200, description: "Paginated list of Atlas connections" })
  @RequirePermissions("monitoring:db-mongodb-atlas:read")
  async listConnections(@Request() req: any, @Query() dto: PaginationDto) {
    return this.queryBus.execute(
      new ListAtlasConnectionsQuery(getOrgId(req), dto.page, dto.limit),
    );
  }

  @Get("connections/:id")
  @ApiOperation({ summary: "Get a MongoDB Atlas connection by ID" })
  @ApiParam({ name: "id", description: "Atlas connection UUID" })
  @ApiResponse({ status: 200, description: "Atlas connection details" })
  @ApiResponse({ status: 404, description: "Connection not found" })
  @RequirePermissions("monitoring:db-mongodb-atlas:read")
  async getConnection(@Request() req: any, @Param("id", ParseUUIDPipe) id: string) {
    return this.queryBus.execute(new GetAtlasConnectionQuery(id, getOrgId(req)));
  }

  @Post("connections")
  @ApiOperation({ summary: "Register a new MongoDB Atlas API connection" })
  @ApiResponse({ status: 201, description: "Connection registered successfully" })
  @ApiResponse({ status: 400, description: "Invalid request body" })
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions("monitoring:db-mongodb-atlas:write")
  async registerConnection(@Request() req: any, @Body() dto: RegisterConnectionDto) {
    return this.commandBus.execute(
      new RegisterAtlasConnectionCommand(
        getOrgId(req),
        dto.workspaceId ?? getWorkspaceId(req),
        dto.name,
        dto.publicKey,
        dto.privateKey,
        dto.groupId,
        dto.orgId,
        dto.collectionInterval,
      ),
    );
  }

  @Put("connections/:id")
  @ApiOperation({ summary: "Update a MongoDB Atlas API connection" })
  @ApiParam({ name: "id", description: "Atlas connection UUID" })
  @ApiResponse({ status: 200, description: "Connection updated successfully" })
  @ApiResponse({ status: 404, description: "Connection not found" })
  @RequirePermissions("monitoring:db-mongodb-atlas:write")
  async updateConnection(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateConnectionDto,
  ) {
    return this.commandBus.execute(
      new UpdateAtlasConnectionCommand(
        id,
        getOrgId(req),
        dto.name,
        dto.publicKey,
        dto.privateKey,
        dto.groupId,
        dto.collectionInterval,
        dto.status,
      ),
    );
  }

  @Delete("connections/:id")
  @ApiOperation({ summary: "Remove a MongoDB Atlas API connection" })
  @ApiParam({ name: "id", description: "Atlas connection UUID" })
  @ApiResponse({ status: 204, description: "Connection deleted successfully" })
  @ApiResponse({ status: 404, description: "Connection not found" })
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions("monitoring:db-mongodb-atlas:delete")
  async deleteConnection(@Request() req: any, @Param("id", ParseUUIDPipe) id: string) {
    return this.commandBus.execute(new DeleteAtlasConnectionCommand(id, getOrgId(req)));
  }

  // ── Connection Actions ────────────────────────────────────────────────

  @Post("connections/:id/test")
  @ApiOperation({ summary: "Test connectivity for a MongoDB Atlas connection" })
  @ApiParam({ name: "id", description: "Atlas connection UUID" })
  @ApiResponse({ status: 200, description: "Connection test result" })
  @RequirePermissions("monitoring:db-mongodb-atlas:write")
  async testConnection(@Request() req: any, @Param("id", ParseUUIDPipe) id: string) {
    return this.commandBus.execute(new TestAtlasConnectionCommand(id, getOrgId(req)));
  }

  @Post("connections/:id/sync-clusters")
  @ApiOperation({ summary: "Sync clusters from MongoDB Atlas for a connection" })
  @ApiParam({ name: "id", description: "Atlas connection UUID" })
  @ApiResponse({ status: 200, description: "Clusters synced successfully" })
  @RequirePermissions("monitoring:db-mongodb-atlas:write")
  async syncClusters(@Request() req: any, @Param("id", ParseUUIDPipe) id: string) {
    return this.commandBus.execute(new SyncAtlasClustersCommand(id, getOrgId(req)));
  }

  // ── Clusters ──────────────────────────────────────────────────────────

  @Get("connections/:id/clusters")
  @ApiOperation({ summary: "List Atlas clusters for a connection" })
  @ApiParam({ name: "id", description: "Atlas connection UUID" })
  @ApiResponse({ status: 200, description: "List of Atlas clusters" })
  @RequirePermissions("monitoring:db-mongodb-atlas:read")
  async getClusters(@Request() req: any, @Param("id", ParseUUIDPipe) id: string) {
    return this.queryBus.execute(new GetAtlasConnectionQuery(id, getOrgId(req)));
  }

  // ── Metrics ───────────────────────────────────────────────────────────

  @Get("connections/:id/clusters/:clusterName/metrics")
  @ApiOperation({ summary: "Get time-series metrics for an Atlas cluster" })
  @ApiParam({ name: "id", description: "Atlas connection UUID" })
  @ApiParam({ name: "clusterName", description: "Atlas cluster name" })
  @ApiQuery({ name: "metricNames", required: false, description: "Comma-separated metric names" })
  @ApiQuery({ name: "from", required: false, description: "Start time (ISO 8601)" })
  @ApiQuery({ name: "to", required: false, description: "End time (ISO 8601)" })
  @ApiQuery({ name: "granularity", required: false, description: "Granularity (PT1M, PT1H, P1D)" })
  @ApiResponse({ status: 200, description: "Cluster metric data" })
  @RequirePermissions("monitoring:db-mongodb-atlas:read")
  async getClusterMetrics(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Param("clusterName") clusterName: string,
    @Query() dto: QueryMetricsDto,
  ) {
    const from = dto.from ? new Date(dto.from) : undefined;
    const to = dto.to ? new Date(dto.to) : undefined;
    const measurementNames = dto.metricNames ? dto.metricNames.split(",") : [];

    return this.queryBus.execute(
      new GetClusterMetricsQuery(
        id,
        getOrgId(req),
        clusterName,
        measurementNames,
        from,
        to,
        dto.granularity,
      ),
    );
  }

  // ── Slow Queries ──────────────────────────────────────────────────────

  @Get("connections/:id/clusters/:clusterName/slow-queries")
  @ApiOperation({ summary: "Get slow queries for an Atlas cluster" })
  @ApiParam({ name: "id", description: "Atlas connection UUID" })
  @ApiParam({ name: "clusterName", description: "Atlas cluster name" })
  @ApiQuery({ name: "from", required: false, description: "Start time (ISO 8601)" })
  @ApiQuery({ name: "to", required: false, description: "End time (ISO 8601)" })
  @ApiQuery({ name: "threshold", required: false, description: "Minimum execution time in ms" })
  @ApiQuery({ name: "namespace", required: false, description: "Filter by namespace (db.collection)" })
  @ApiResponse({ status: 200, description: "Paginated slow query results" })
  @RequirePermissions("monitoring:db-mongodb-atlas:read")
  async getSlowQueries(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Param("clusterName") clusterName: string,
    @Query() dto: QuerySlowQueriesDto,
  ) {
    const from = dto.from ? new Date(dto.from) : undefined;
    const to = dto.to ? new Date(dto.to) : undefined;

    return this.queryBus.execute(
      new GetSlowQueriesQuery(
        id,
        getOrgId(req),
        clusterName,
        from,
        to,
        dto.threshold,
        dto.namespace,
        dto.page,
        dto.limit,
      ),
    );
  }

  // ── Alerts ────────────────────────────────────────────────────────────

  @Get("connections/:id/alerts")
  @ApiOperation({ summary: "Get active alerts for a MongoDB Atlas connection" })
  @ApiParam({ name: "id", description: "Atlas connection UUID" })
  @ApiQuery({ name: "status", required: false, description: "Filter by alert status (OPEN|CLOSED)" })
  @ApiResponse({ status: 200, description: "Paginated list of Atlas alerts" })
  @RequirePermissions("monitoring:db-mongodb-atlas:read")
  async getAlerts(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Query() dto: QueryAlertsDto,
  ) {
    return this.queryBus.execute(
      new GetAtlasAlertsQuery(id, getOrgId(req), dto.status, dto.page, dto.limit),
    );
  }

  // ── Backup Snapshots ──────────────────────────────────────────────────

  @Get("connections/:id/clusters/:clusterName/snapshots")
  @ApiOperation({ summary: "Get backup snapshots for an Atlas cluster" })
  @ApiParam({ name: "id", description: "Atlas connection UUID" })
  @ApiParam({ name: "clusterName", description: "Atlas cluster name" })
  @ApiResponse({ status: 200, description: "Paginated list of backup snapshots" })
  @RequirePermissions("monitoring:db-mongodb-atlas:read")
  async getSnapshots(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Param("clusterName") clusterName: string,
    @Query() dto: QuerySnapshotsDto,
  ) {
    return this.queryBus.execute(
      new GetBackupSnapshotsQuery(id, clusterName, getOrgId(req), dto.page, dto.limit),
    );
  }
}
