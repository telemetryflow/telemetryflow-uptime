import { Controller, Get, Param, Query, ParseUUIDPipe, UseGuards, Request } from "@nestjs/common";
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
import { GetQueryResponseTimeQuery } from "../../application/queries/GetQueryResponseTime.query";
import { GetPXCStatusQuery } from "../../application/queries/GetPXCStatus.query";
import { GetPerconaThreadPoolQuery } from "../../application/queries/GetPerconaThreadPool.query";
import { GetXtraBackupMetricsQuery } from "../../application/queries/GetXtraBackupMetrics.query";
import { GetAuditMetricsQuery } from "../../application/queries/GetAuditMetrics.query";
import { GetPerconaUserStatsQuery } from "../../application/queries/GetPerconaUserStats.query";

@ApiTags("Database Monitoring - Percona")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller("db-monitoring/mysql")
export class PerconaMonitoringController {
  constructor(private readonly queryBus: QueryBus) {}

  private getOrgId(req: any): string {
    return resolveOrganizationId(req);
  }

  @Get("instances/:id/percona/query-response-time")
  @RequirePermissions("monitoring:db-percona:read")
  @ApiOperation({
    summary: "Get Percona Query Response Time histogram",
    description:
      "Returns the Query Response Time histogram from the Percona query_response_time plugin. Useful for analyzing latency distribution.",
  })
  @ApiParam({ name: "id", type: "string", description: "Instance UUID" })
  @ApiQuery({
    name: "from",
    required: false,
    description: "Start time (ISO 8601)",
  })
  @ApiQuery({ name: "to", required: false, description: "End time (ISO 8601)" })
  @ApiResponse({ status: 200, description: "Query Response Time histogram" })
  @ApiResponse({ status: 400, description: "Bad request" })
  @ApiResponse({ status: 404, description: "Instance not found" })
  async getQueryResponseTime(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ) {
    const orgId = this.getOrgId(req);
    const fromTs = from ? new Date(from) : new Date(Date.now() - 3600_000);
    const toTs = to ? new Date(to) : new Date();
    return this.queryBus.execute(
      new GetQueryResponseTimeQuery(id, orgId, fromTs, toTs),
    );
  }

  @Get("instances/:id/percona/pxc")
  @RequirePermissions("monitoring:db-percona:read")
  @ApiOperation({
    summary: "Get Percona XtraDB Cluster (PXC) metrics",
    description:
      "Returns Percona XtraDB Cluster metrics including cluster status, node state, wsrep flow control, and replication lag.",
  })
  @ApiParam({ name: "id", type: "string", description: "Instance UUID" })
  @ApiQuery({
    name: "from",
    required: false,
    description: "Start time (ISO 8601)",
  })
  @ApiQuery({ name: "to", required: false, description: "End time (ISO 8601)" })
  @ApiResponse({ status: 200, description: "PXC cluster metrics" })
  @ApiResponse({ status: 400, description: "Bad request" })
  @ApiResponse({ status: 404, description: "Instance not found" })
  async getPXCStatus(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ) {
    const orgId = this.getOrgId(req);
    const fromTs = from ? new Date(from) : new Date(Date.now() - 3600_000);
    const toTs = to ? new Date(to) : new Date();
    return this.queryBus.execute(
      new GetPXCStatusQuery(id, orgId, fromTs, toTs),
    );
  }

  @Get("instances/:id/percona/threadpool")
  @RequirePermissions("monitoring:db-percona:read")
  @ApiOperation({
    summary: "Get Percona thread pool metrics",
    description:
      "Returns Percona thread pool metrics including active threads, queue depth, and overflow counters.",
  })
  @ApiParam({ name: "id", type: "string", description: "Instance UUID" })
  @ApiQuery({
    name: "from",
    required: false,
    description: "Start time (ISO 8601)",
  })
  @ApiQuery({ name: "to", required: false, description: "End time (ISO 8601)" })
  @ApiResponse({ status: 200, description: "Thread pool metrics" })
  @ApiResponse({ status: 400, description: "Bad request" })
  @ApiResponse({ status: 404, description: "Instance not found" })
  async getThreadPoolMetrics(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ) {
    const orgId = this.getOrgId(req);
    const fromTs = from ? new Date(from) : new Date(Date.now() - 3600_000);
    const toTs = to ? new Date(to) : new Date();
    return this.queryBus.execute(
      new GetPerconaThreadPoolQuery(id, orgId, fromTs, toTs),
    );
  }

  @Get("instances/:id/percona/user-stats")
  @RequirePermissions("monitoring:db-percona:read")
  @ApiOperation({
    summary: "Get Percona user statistics",
    description:
      "Returns per-user activity statistics from the Percona userstat plugin including CPU time, rows read/written, and connection counts.",
  })
  @ApiParam({ name: "id", type: "string", description: "Instance UUID" })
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
  @ApiQuery({ name: "page", required: false, type: Number, description: "Page number" })
  @ApiQuery({ name: "pageSize", required: false, type: Number, description: "Page size" })
  @ApiResponse({ status: 200, description: "Per-user statistics" })
  @ApiResponse({ status: 400, description: "Bad request" })
  @ApiResponse({ status: 404, description: "Instance not found" })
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
    const fromTs = from ? new Date(from) : new Date(Date.now() - 3600_000);
    const toTs = to ? new Date(to) : new Date();
    return this.queryBus.execute(
      new GetPerconaUserStatsQuery(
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

  @Get("instances/:id/percona/xtrabackup")
  @RequirePermissions("monitoring:db-percona:read")
  @ApiOperation({
    summary: "Get Percona XtraBackup metrics",
    description:
      "Returns XtraBackup metrics including backup progress, throughput, and last backup status.",
  })
  @ApiParam({ name: "id", type: "string", description: "Instance UUID" })
  @ApiQuery({
    name: "from",
    required: false,
    description: "Start time (ISO 8601)",
  })
  @ApiQuery({ name: "to", required: false, description: "End time (ISO 8601)" })
  @ApiResponse({ status: 200, description: "XtraBackup metrics" })
  @ApiResponse({ status: 400, description: "Bad request" })
  @ApiResponse({ status: 404, description: "Instance not found" })
  async getXtraBackupMetrics(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ) {
    const orgId = this.getOrgId(req);
    const fromTs = from ? new Date(from) : new Date(Date.now() - 3600_000);
    const toTs = to ? new Date(to) : new Date();
    return this.queryBus.execute(
      new GetXtraBackupMetricsQuery(id, orgId, fromTs, toTs),
    );
  }

  @Get("instances/:id/percona/audit")
  @RequirePermissions("monitoring:db-percona:read")
  @ApiOperation({
    summary: "Get Percona audit plugin metrics",
    description:
      "Returns metrics from the Percona audit log plugin including event counts, sizes, and rate over the requested window.",
  })
  @ApiParam({ name: "id", type: "string", description: "Instance UUID" })
  @ApiQuery({
    name: "from",
    required: false,
    description: "Start time (ISO 8601)",
  })
  @ApiQuery({ name: "to", required: false, description: "End time (ISO 8601)" })
  @ApiResponse({ status: 200, description: "Audit plugin metrics" })
  @ApiResponse({ status: 400, description: "Bad request" })
  @ApiResponse({ status: 404, description: "Instance not found" })
  async getAuditMetrics(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ) {
    const orgId = this.getOrgId(req);
    const fromTs = from ? new Date(from) : new Date(Date.now() - 3600_000);
    const toTs = to ? new Date(to) : new Date();
    return this.queryBus.execute(
      new GetAuditMetricsQuery(id, orgId, fromTs, toTs),
    );
  }
}
