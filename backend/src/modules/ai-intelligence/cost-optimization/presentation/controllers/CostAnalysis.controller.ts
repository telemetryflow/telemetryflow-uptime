import { requireOrgId } from "@/shared/utils/org-resolver";
import { Controller, Get, Query, UseGuards, Request } from "@nestjs/common";
import { ApiTags, ApiBearerAuth, ApiOperation } from "@nestjs/swagger";
import { QueryBus } from "@nestjs/cqrs";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import { CostAnalysisQueryRequest } from "../dto/CostAnalysisQuery.request";
import { GetCostBreakdownQuery } from "../../application/queries/GetCostBreakdown.query";
import { GetCostTrendQuery } from "../../application/queries/GetCostTrend.query";
import { GetCostByProviderQuery } from "../../application/queries/GetCostByProvider.query";
import { GetTopServicesQuery } from "../../application/queries/GetTopServices.query";

@ApiTags('cost-analysis')
@ApiBearerAuth()
@Controller("cost-analysis")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class CostAnalysisController {
  constructor(private readonly queryBus: QueryBus) {}

  private defaultFrom() {
    const d = new Date();
    d.setDate(1);
    d.setHours(0, 0, 0, 0);
    return d;
  }

  @Get("breakdown")
  @ApiOperation({ summary: 'Get cost breakdown', description: 'Returns cost breakdown grouped by provider and service for a given time range.' })
  @RequirePermissions("ai-intelligence:read")
  breakdown(@Request() req: any, @Query() q: CostAnalysisQueryRequest) {
    const from = q.from ? new Date(q.from) : this.defaultFrom();
    const to = q.to ? new Date(q.to) : new Date();
    return this.queryBus.execute(
      new GetCostBreakdownQuery(
        requireOrgId(req.user),
        from,
        to,
        q.groupBy ?? ["provider", "service_name"],
        q.providers,
      ),
    );
  }

  @Get("trend")
  @ApiOperation({ summary: 'Get cost trend', description: 'Returns daily cost totals over a rolling time window for trend analysis.' })
  @RequirePermissions("ai-intelligence:read")
  trend(@Request() req: any, @Query() q: CostAnalysisQueryRequest) {
    const from = q.from
      ? new Date(q.from)
      : new Date(Date.now() - 30 * 86400000);
    const to = q.to ? new Date(q.to) : new Date();
    return this.queryBus.execute(
      new GetCostTrendQuery(
        requireOrgId(req.user),
        from,
        to,
        q.providers,
      ),
    );
  }

  @Get("by-provider")
  @ApiOperation({ summary: 'Get cost by provider', description: 'Returns aggregated costs grouped by cloud provider for comparison.' })
  @RequirePermissions("ai-intelligence:read")
  byProvider(@Request() req: any, @Query() q: CostAnalysisQueryRequest) {
    const from = q.from ? new Date(q.from) : this.defaultFrom();
    const to = q.to ? new Date(q.to) : new Date();
    return this.queryBus.execute(
      new GetCostByProviderQuery(requireOrgId(req.user), from, to),
    );
  }

  @Get("top-services")
  @ApiOperation({ summary: 'Get top cost services', description: 'Returns the highest-spend cloud services ranked by total cost in a given time range.' })
  @RequirePermissions("ai-intelligence:read")
  topServices(@Request() req: any, @Query() q: CostAnalysisQueryRequest) {
    const from = q.from ? new Date(q.from) : this.defaultFrom();
    const to = q.to ? new Date(q.to) : new Date();
    return this.queryBus.execute(
      new GetTopServicesQuery(
        requireOrgId(req.user),
        from,
        to,
        q.limit ?? 10,
      ),
    );
  }
}
