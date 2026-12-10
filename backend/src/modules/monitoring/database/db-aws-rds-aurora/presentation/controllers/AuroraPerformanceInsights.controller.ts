import { resolveOrganizationId } from "@/shared/utils/org-resolver";
import {
  Controller,
  Get,
  Param,
  Query,
  Request,
  ParseUUIDPipe,
  UseGuards,
} from "@nestjs/common";
import { QueryBus } from "@nestjs/cqrs";
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse, ApiParam, ApiQuery } from "@nestjs/swagger";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";

@ApiTags("DB Monitoring - Aurora Performance Insights")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller("db-monitoring/aurora/clusters/:id/performance-insights")
export class AuroraPerformanceInsightsController {
  constructor(private readonly queryBus: QueryBus) {}

  private getOrgId(req: any): string {
    return resolveOrganizationId(req);
  }

  @Get()
  @ApiOperation({ summary: 'Get Aurora Performance Insights overview for a cluster', description: 'Returns cluster details annotated with the Performance Insights time range used for subsequent calls.' })
  @ApiParam({ name: 'id', type: 'string', description: 'Aurora cluster UUID' })
  @ApiQuery({ name: 'from', required: false, description: 'Start time (ISO 8601)' })
  @ApiQuery({ name: 'to', required: false, description: 'End time (ISO 8601)' })
  @ApiResponse({ status: 200, description: 'Performance Insights overview' })
  @ApiResponse({ status: 400, description: 'Invalid query parameters' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @ApiResponse({ status: 404, description: 'Cluster not found' })
  @RequirePermissions("monitoring:db-aws-rds-aurora:read")
  async getOverview(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ) {
    const { GetAuroraClusterQuery } = await import("../../application/queries/get-aurora-cluster.query");
    const cluster = await this.queryBus.execute(
      new GetAuroraClusterQuery(id, this.getOrgId(req)),
    );

    if (!cluster) return null;

    const fromTs = from ? new Date(from) : new Date(Date.now() - 3600_000);
    const toTs = to ? new Date(to) : new Date();

    return {
      ...cluster,
      performanceInsightsTimeRange: {
        from: fromTs.toISOString(),
        to: toTs.toISOString(),
      },
    };
  }

  @Get("top-sql")
  @ApiOperation({ summary: 'Get top SQL statements by load from Performance Insights', description: 'Returns the SQL statements with the highest DB load averaged over the requested time window.' })
  @ApiParam({ name: 'id', type: 'string', description: 'Aurora cluster UUID' })
  @ApiQuery({ name: 'from', required: false, description: 'Start time (ISO 8601)' })
  @ApiQuery({ name: 'to', required: false, description: 'End time (ISO 8601)' })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Maximum number of SQL statements to return' })
  @ApiResponse({ status: 200, description: 'Top SQL statements' })
  @ApiResponse({ status: 400, description: 'Invalid query parameters' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @ApiResponse({ status: 404, description: 'Cluster not found' })
  @RequirePermissions("monitoring:db-aws-rds-aurora:read")
  async getTopSQL(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
    @Query("limit") limit?: string,
  ) {
    const { GetTopSQLQuery } = await import("../../application/queries/get-top-sql.query");
    const fromTs = from ? new Date(from) : new Date(Date.now() - 3600_000);
    const toTs = to ? new Date(to) : new Date();

    return this.queryBus.execute(
      new GetTopSQLQuery(id, this.getOrgId(req), fromTs, toTs, limit ? Number(limit) : 25),
    );
  }

  @Get("wait-events")
  @ApiOperation({ summary: 'Get wait event breakdown from Performance Insights', description: 'Returns the wait event distribution for the cluster over the requested time window.' })
  @ApiParam({ name: 'id', type: 'string', description: 'Aurora cluster UUID' })
  @ApiQuery({ name: 'from', required: false, description: 'Start time (ISO 8601)' })
  @ApiQuery({ name: 'to', required: false, description: 'End time (ISO 8601)' })
  @ApiResponse({ status: 200, description: 'Wait events data' })
  @ApiResponse({ status: 400, description: 'Invalid query parameters' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @ApiResponse({ status: 404, description: 'Cluster not found' })
  @RequirePermissions("monitoring:db-aws-rds-aurora:read")
  async getWaitEvents(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ) {
    const { GetWaitEventsQuery } = await import("../../application/queries/get-wait-events.query");
    const fromTs = from ? new Date(from) : new Date(Date.now() - 3600_000);
    const toTs = to ? new Date(to) : new Date();

    return this.queryBus.execute(
      new GetWaitEventsQuery(id, this.getOrgId(req), fromTs, toTs),
    );
  }
}
