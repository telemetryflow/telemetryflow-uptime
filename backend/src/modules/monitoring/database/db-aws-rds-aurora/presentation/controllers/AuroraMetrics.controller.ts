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
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse, ApiParam } from "@nestjs/swagger";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import { AuroraMetricsQueryDto } from "../../application/dto/aurora-metrics-query.dto";

@ApiTags("DB Monitoring - AWS RDS Aurora Metrics")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller("db-monitoring/aurora/clusters/:id/metrics")
export class AuroraMetricsController {
  constructor(private readonly queryBus: QueryBus) {}

  private getOrgId(req: any): string {
    return resolveOrganizationId(req);
  }

  @Get()
  @ApiOperation({ summary: 'Get time-series metrics for an Aurora cluster', description: 'Returns aggregated time-series metrics for the cluster. Defaults to the last hour at 1-minute resolution.' })
  @ApiParam({ name: 'id', type: 'string', description: 'Aurora cluster UUID' })
  @ApiResponse({ status: 200, description: 'Cluster metrics' })
  @ApiResponse({ status: 400, description: 'Invalid query parameters' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @ApiResponse({ status: 404, description: 'Cluster not found' })
  @RequirePermissions("monitoring:db-aws-rds-aurora:read")
  async getClusterMetrics(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Query() dto: AuroraMetricsQueryDto,
  ) {
    const { GetAuroraMetricsQuery } = await import("../../application/queries/get-aurora-metrics.query");
    const metricNames = dto.metric_names ? dto.metric_names.split(",") : [];
    const from = dto.from ? new Date(dto.from) : new Date(Date.now() - 3600_000);
    const to = dto.to ? new Date(dto.to) : new Date();
    const interval = (dto.interval as "1m" | "1h" | "1d") ?? "1m";

    return this.queryBus.execute(
      new GetAuroraMetricsQuery(id, this.getOrgId(req), metricNames, from, to, interval),
    );
  }

  @Get("instances/:instanceId")
  @ApiOperation({ summary: 'Get time-series metrics for a specific Aurora instance', description: 'Returns aggregated time-series metrics for a single instance within the cluster.' })
  @ApiParam({ name: 'id', type: 'string', description: 'Aurora cluster UUID' })
  @ApiParam({ name: 'instanceId', type: 'string', description: 'Aurora instance UUID' })
  @ApiResponse({ status: 200, description: 'Instance metrics' })
  @ApiResponse({ status: 400, description: 'Invalid query parameters' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @ApiResponse({ status: 404, description: 'Cluster or instance not found' })
  @RequirePermissions("monitoring:db-aws-rds-aurora:read")
  async getInstanceMetrics(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Param("instanceId", ParseUUIDPipe) instanceId: string,
    @Query() dto: AuroraMetricsQueryDto,
  ) {
    const { GetInstanceMetricsQuery } = await import("../../application/queries/get-instance-metrics.query");
    const metricNames = dto.metric_names ? dto.metric_names.split(",") : [];
    const from = dto.from ? new Date(dto.from) : new Date(Date.now() - 3600_000);
    const to = dto.to ? new Date(dto.to) : new Date();
    const interval = (dto.interval as "1m" | "1h" | "1d") ?? "1m";

    return this.queryBus.execute(
      new GetInstanceMetricsQuery(instanceId, this.getOrgId(req), metricNames, from, to, interval),
    );
  }
}
