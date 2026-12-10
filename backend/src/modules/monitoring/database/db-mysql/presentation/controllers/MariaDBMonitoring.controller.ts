import {
  Controller,
  Get,
  Param,
  Query,
  ParseUUIDPipe,
  NotFoundException,
  UseGuards,
  Request,
} from "@nestjs/common";
import { QueryBus } from "@nestjs/cqrs";
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
} from "@nestjs/swagger";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import { resolveOrganizationId } from "@/shared/utils/org-resolver";
import { GetQueryCacheMetricsQuery } from "../../application/queries/GetQueryCacheMetrics.query";
import { GetAriaMetricsQuery } from "../../application/queries/GetAriaMetrics.query";
import { GetColumnStoreMetricsQuery } from "../../application/queries/GetColumnStoreMetrics.query";
import { GetSpiderMetricsQuery } from "../../application/queries/GetSpiderMetrics.query";
import { GetThreadPoolMetricsQuery } from "../../application/queries/GetThreadPoolMetrics.query";
import { GetReplicationChannelsQuery } from "../../application/queries/GetReplicationChannels.query";
import { GetUserStatsQuery } from "../../application/queries/GetUserStats.query";
import { GetInstanceQuery } from "../../application/queries/GetInstance.query";

@ApiTags("Database Monitoring - MariaDB")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller("db-monitoring/mysql")
export class MariaDBMonitoringController {
  constructor(private readonly queryBus: QueryBus) {}

  private getOrgId(req: any): string {
    return resolveOrganizationId(req);
  }

  /**
   * Get query cache metrics for a MariaDB instance
   * Query cache was removed in MySQL 8.0 but is still available in MariaDB
   */
  @Get("instances/:id/mariadb/query-cache")
  @RequirePermissions("monitoring:db-mariadb:read")
  @ApiOperation({
    summary: "Get MariaDB query cache metrics",
    description:
      "Returns query cache metrics including hit ratio, fragmentation, memory utilization. Returns 404 for non-MariaDB instances.",
  })
  @ApiParam({ name: "id", description: "Instance UUID" })
  @ApiQuery({
    name: "from",
    required: false,
    description: "Start time (ISO 8601)",
  })
  @ApiQuery({ name: "to", required: false, description: "End time (ISO 8601)" })
  @ApiResponse({ status: 200, description: "Query cache metrics" })
  @ApiResponse({ status: 400, description: "Bad request" })
  @ApiResponse({ status: 404, description: "Instance not found or not a MariaDB instance" })
  async getQueryCacheMetrics(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ) {
    const orgId = this.getOrgId(req);
    await this.verifyMariaDBInstance(id, orgId);

    const fromTs = from ? new Date(from) : new Date(Date.now() - 3600_000);
    const toTs = to ? new Date(to) : new Date();

    return this.queryBus.execute(
      new GetQueryCacheMetricsQuery(id, orgId, fromTs, toTs),
    );
  }

  /**
   * Get Aria engine metrics for a MariaDB instance
   * Aria is MariaDB's crash-safe storage engine
   */
  @Get("instances/:id/mariadb/aria")
  @RequirePermissions("monitoring:db-mariadb:read")
  @ApiOperation({
    summary: "Get MariaDB Aria engine metrics",
    description:
      "Returns Aria engine metrics including pagecache hit ratio, blocks usage. Returns 404 for non-MariaDB instances.",
  })
  @ApiParam({ name: "id", description: "Instance UUID" })
  @ApiQuery({
    name: "from",
    required: false,
    description: "Start time (ISO 8601)",
  })
  @ApiQuery({ name: "to", required: false, description: "End time (ISO 8601)" })
  @ApiResponse({ status: 200, description: "Aria engine metrics" })
  @ApiResponse({ status: 400, description: "Bad request" })
  @ApiResponse({ status: 404, description: "Instance not found or not a MariaDB instance" })
  async getAriaMetrics(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ) {
    const orgId = this.getOrgId(req);
    await this.verifyMariaDBInstance(id, orgId);

    const fromTs = from ? new Date(from) : new Date(Date.now() - 3600_000);
    const toTs = to ? new Date(to) : new Date();

    return this.queryBus.execute(
      new GetAriaMetricsQuery(id, orgId, fromTs, toTs),
    );
  }

  /**
   * Get ColumnStore metrics for a MariaDB instance
   * ColumnStore is MariaDB's columnar analytics engine
   */
  @Get("instances/:id/mariadb/columnstore")
  @RequirePermissions("monitoring:db-mariadb:read")
  @ApiOperation({
    summary: "Get MariaDB ColumnStore metrics",
    description:
      "Returns ColumnStore metrics including extent utilization, PM cache hit ratio, batch insert throughput. Returns 404 for non-MariaDB instances.",
  })
  @ApiParam({ name: "id", description: "Instance UUID" })
  @ApiQuery({
    name: "from",
    required: false,
    description: "Start time (ISO 8601)",
  })
  @ApiQuery({ name: "to", required: false, description: "End time (ISO 8601)" })
  @ApiResponse({ status: 200, description: "ColumnStore metrics" })
  @ApiResponse({ status: 400, description: "Bad request" })
  @ApiResponse({ status: 404, description: "Instance not found or not a MariaDB instance" })
  async getColumnStoreMetrics(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ) {
    const orgId = this.getOrgId(req);
    await this.verifyMariaDBInstance(id, orgId);

    const fromTs = from ? new Date(from) : new Date(Date.now() - 3600_000);
    const toTs = to ? new Date(to) : new Date();

    return this.queryBus.execute(
      new GetColumnStoreMetricsQuery(id, orgId, fromTs, toTs),
    );
  }

  /**
   * Get Spider engine metrics for a MariaDB instance
   * Spider is MariaDB's sharding/storage engine
   */
  @Get("instances/:id/mariadb/spider")
  @RequirePermissions("monitoring:db-mariadb:read")
  @ApiOperation({
    summary: "Get MariaDB Spider engine metrics",
    description:
      "Returns Spider engine metrics including connection pool utilization, link errors, remote thread activity. Returns 404 for non-MariaDB instances.",
  })
  @ApiParam({ name: "id", description: "Instance UUID" })
  @ApiQuery({
    name: "from",
    required: false,
    description: "Start time (ISO 8601)",
  })
  @ApiQuery({ name: "to", required: false, description: "End time (ISO 8601)" })
  @ApiResponse({ status: 200, description: "Spider engine metrics" })
  @ApiResponse({ status: 400, description: "Bad request" })
  @ApiResponse({ status: 404, description: "Instance not found or not a MariaDB instance" })
  async getSpiderMetrics(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ) {
    const orgId = this.getOrgId(req);
    await this.verifyMariaDBInstance(id, orgId);

    const fromTs = from ? new Date(from) : new Date(Date.now() - 3600_000);
    const toTs = to ? new Date(to) : new Date();

    return this.queryBus.execute(
      new GetSpiderMetricsQuery(id, orgId, fromTs, toTs),
    );
  }

  /**
   * Get thread pool metrics for a MariaDB instance
   * Thread pool is MariaDB's connection pooling feature
   */
  @Get("instances/:id/mariadb/thread-pool")
  @RequirePermissions("monitoring:db-mariadb:read")
  @ApiOperation({
    summary: "Get MariaDB thread pool metrics",
    description:
      "Returns thread pool metrics including utilization, queue depth, overflow counters. Returns 404 for non-MariaDB instances.",
  })
  @ApiParam({ name: "id", description: "Instance UUID" })
  @ApiQuery({
    name: "from",
    required: false,
    description: "Start time (ISO 8601)",
  })
  @ApiQuery({ name: "to", required: false, description: "End time (ISO 8601)" })
  @ApiResponse({ status: 200, description: "Thread pool metrics" })
  @ApiResponse({ status: 400, description: "Bad request" })
  @ApiResponse({ status: 404, description: "Instance not found or not a MariaDB instance" })
  async getThreadPoolMetrics(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ) {
    const orgId = this.getOrgId(req);
    await this.verifyMariaDBInstance(id, orgId);

    const fromTs = from ? new Date(from) : new Date(Date.now() - 3600_000);
    const toTs = to ? new Date(to) : new Date();

    return this.queryBus.execute(
      new GetThreadPoolMetricsQuery(id, orgId, fromTs, toTs),
    );
  }

  /**
   * Get user statistics for a MariaDB instance
   * Requires userstat plugin to be enabled in MariaDB
   */
  @Get("instances/:id/mariadb/user-stats")
  @RequirePermissions("monitoring:db-mariadb:read")
  @ApiOperation({
    summary: "Get MariaDB user statistics",
    description:
      "Returns per-user activity statistics including CPU time, rows read/written, connection counts. Requires userstat plugin. Returns 404 for non-MariaDB instances.",
  })
  @ApiParam({ name: "id", description: "Instance UUID" })
  @ApiQuery({
    name: "from",
    required: false,
    description: "Start time (ISO 8601)",
  })
  @ApiQuery({ name: "to", required: false, description: "End time (ISO 8601)" })
  @ApiQuery({ name: "sortBy", required: false, description: "Sort field" })
  @ApiQuery({
    name: "order",
    required: false,
    description: "Sort order (ASC/DESC)",
  })
  @ApiQuery({ name: "page", required: false, description: "Page number" })
  @ApiQuery({ name: "pageSize", required: false, description: "Page size" })
  @ApiResponse({ status: 200, description: "Per-user statistics" })
  @ApiResponse({ status: 400, description: "Bad request" })
  @ApiResponse({ status: 404, description: "Instance not found or not a MariaDB instance" })
  async getUserStats(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
    @Query("sortBy") sortBy = "cpu_time",
    @Query("order") order: "ASC" | "DESC" = "DESC",
    @Query("page") page = 1,
    @Query("pageSize") pageSize = 50,
  ) {
    const orgId = this.getOrgId(req);
    await this.verifyMariaDBInstance(id, orgId);

    const fromTs = from ? new Date(from) : new Date(Date.now() - 3600_000);
    const toTs = to ? new Date(to) : new Date();

    return this.queryBus.execute(
      new GetUserStatsQuery(
        id,
        orgId,
        fromTs,
        toTs,
        sortBy,
        order,
        page,
        pageSize,
      ),
    );
  }

  /**
   * Get multi-source replication channels for a MariaDB instance
   * MariaDB supports multiple replication sources simultaneously
   */
  @Get("instances/:id/mariadb/replication-channels")
  @RequirePermissions("monitoring:db-mariadb:read")
  @ApiOperation({
    summary: "Get MariaDB multi-source replication channels",
    description:
      "Returns per-channel replication status including lag, GTID positions, thread states. Returns 404 for non-MariaDB instances.",
  })
  @ApiParam({ name: "id", description: "Instance UUID" })
  @ApiQuery({
    name: "from",
    required: false,
    description: "Start time (ISO 8601)",
  })
  @ApiQuery({ name: "to", required: false, description: "End time (ISO 8601)" })
  @ApiResponse({ status: 200, description: "Multi-source replication channel status" })
  @ApiResponse({ status: 400, description: "Bad request" })
  @ApiResponse({ status: 404, description: "Instance not found or not a MariaDB instance" })
  async getReplicationChannels(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ) {
    const orgId = this.getOrgId(req);
    await this.verifyMariaDBInstance(id, orgId);

    const fromTs = from ? new Date(from) : new Date(Date.now() - 3600_000);
    const toTs = to ? new Date(to) : new Date();

    return this.queryBus.execute(
      new GetReplicationChannelsQuery(id, orgId, fromTs, toTs),
    );
  }

  /**
   * Helper method to verify the instance is a MariaDB instance
   * This would query the database_instances table to check the flavor field
   * For now, this is a placeholder implementation
   */
  private async verifyMariaDBInstance(
    instanceId: string,
    organizationId: string,
  ): Promise<void> {
    const instance = await this.queryBus.execute(
      new GetInstanceQuery(instanceId, organizationId),
    );
    if (!instance) {
      throw new NotFoundException(`Instance ${instanceId} not found`);
    }
    if (instance.flavor !== "mariadb") {
      throw new NotFoundException(
        `Instance ${instanceId} is not a MariaDB instance (flavor: ${instance.flavor})`,
      );
    }
  }
}
