import { Controller, Get, Param, Query, UseGuards } from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
  ApiParam,
} from "@nestjs/swagger";
import { QueryBus } from "@nestjs/cqrs";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import { CurrentUser } from "@/modules/auth/presentation/decorators/current-user.decorator";
import { AuthenticatedUser } from "@/modules/auth/interfaces/jwt-payload.interface";
import { requireOrgId } from "@/shared/utils/org-resolver";
import { TenantContext, TimeRange } from "@/modules/query/domain/value-objects";
import {
  QueryTracesQuery,
  GetTraceByIdQuery,
  GetTraceSummariesQuery,
} from "@/modules/query/application/queries";

@ApiTags('telemetry/correlations')
@ApiBearerAuth('JWT')
@Controller("telemetry/correlations")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class CorrelationsController {
  constructor(private readonly queryBus: QueryBus) {}

  @Get()
  @RequirePermissions("telemetry:correlations:read")
  @ApiOperation({ summary: "Query signal correlations" })
  @ApiResponse({ status: 200, description: 'Signal correlations list' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiQuery({ name: "serviceName", required: false, type: String })
  @ApiQuery({ name: "correlationType", required: false, type: String })
  @ApiQuery({ name: "from", required: true, type: String })
  @ApiQuery({ name: "to", required: true, type: String })
  async query(
    @CurrentUser() user: AuthenticatedUser,
    @Query("serviceName") serviceName?: string,
    @Query("correlationType") correlationType?: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ) {
    const tenantContext = TenantContext.create({
      organizationId: requireOrgId(user),
    });
    // Optional from/to at runtime — default to last 24h (avoids Invalid Date 500)
    const timeRange =
      from && to
        ? TimeRange.fromStrings(from, to)
        : TimeRange.lastHours(24);
    const filter = {
      serviceName,
      ...(correlationType ? { spanName: correlationType } : {}),
    };
    return this.queryBus.execute(
      new QueryTracesQuery(tenantContext, timeRange, filter),
    );
  }

  @Get("trace/:traceId")
  @RequirePermissions("telemetry:correlations:read")
  @ApiOperation({ summary: "Get all signals correlated to a trace" })
  @ApiResponse({ status: 200, description: 'Correlated signals for trace' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiParam({ name: "traceId", description: "Trace ID" })
  async getForTrace(
    @CurrentUser() user: AuthenticatedUser,
    @Param("traceId") traceId: string,
  ) {
    const tenantContext = TenantContext.create({
      organizationId: requireOrgId(user),
    });
    return this.queryBus.execute(new GetTraceByIdQuery(tenantContext, traceId));
  }

  @Get("service")
  @RequirePermissions("telemetry:correlations:read")
  @ApiOperation({ summary: "Get correlated signals by service" })
  @ApiResponse({ status: 200, description: 'Correlated signals for service' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiQuery({ name: "serviceName", required: true, type: String })
  @ApiQuery({ name: "from", required: true, type: String })
  @ApiQuery({ name: "to", required: true, type: String })
  async getForService(
    @CurrentUser() user: AuthenticatedUser,
    @Query("serviceName") serviceName: string,
    @Query("from") from: string,
    @Query("to") to: string,
  ) {
    const tenantContext = TenantContext.create({
      organizationId: requireOrgId(user),
    });
    const timeRange = TimeRange.fromStrings(from, to);
    const filter = { serviceName };
    return this.queryBus.execute(
      new QueryTracesQuery(tenantContext, timeRange, filter),
    );
  }

  @Get("timeline")
  @RequirePermissions("telemetry:correlations:read")
  @ApiOperation({ summary: "Get unified timeline view" })
  @ApiResponse({ status: 200, description: 'Unified timeline data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiQuery({ name: "serviceName", required: true, type: String })
  @ApiQuery({ name: "from", required: true, type: String })
  @ApiQuery({ name: "to", required: true, type: String })
  @ApiQuery({ name: "limit", required: false, type: Number })
  async getTimeline(
    @CurrentUser() user: AuthenticatedUser,
    @Query("serviceName") serviceName: string,
    @Query("from") from: string,
    @Query("to") to: string,
    @Query("limit") limit?: number,
  ) {
    const tenantContext = TenantContext.create({
      organizationId: requireOrgId(user),
    });
    const timeRange = TimeRange.fromStrings(from, to);
    const filter = { serviceName };
    const pagination = limit ? { limit } : undefined;
    return this.queryBus.execute(
      new GetTraceSummariesQuery(tenantContext, timeRange, filter, pagination),
    );
  }
}
