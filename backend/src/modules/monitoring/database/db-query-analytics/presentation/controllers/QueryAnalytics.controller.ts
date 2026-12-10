import { Controller, Get, Param, Query, UseGuards, Req, Sse, MessageEvent } from "@nestjs/common";
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse, ApiParam } from "@nestjs/swagger";
import { Observable, interval, mergeMap } from "rxjs";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import { QueryAnalyticsService } from "../../application/services/QueryAnalytics.service";
import { ListQANQueriesDto, GetQANQueryDetailDto, GetQANFiltersDto } from "../dto/query-analytics.dto";
import { resolveOrganizationId } from "@/shared/utils/org-resolver";

@ApiTags("DB Monitoring — Query Analytics (QAN)")
@ApiBearerAuth()
@Controller("db-monitoring/query-analytics")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class QueryAnalyticsController {
  constructor(private readonly qanService: QueryAnalyticsService) {}

  @Get()
  @ApiOperation({ summary: "List queries across all DB engines", description: "Returns aggregated query analytics across PostgreSQL, MySQL, and other supported engines with filtering by engine, instance, and time range." })
  @ApiResponse({ status: 200, description: "Aggregated query list" })
  @ApiResponse({ status: 400, description: "Invalid query parameters" })
  @RequirePermissions("monitoring:db-qan:read")
  async listQueries(@Query() dto: ListQANQueriesDto, @Req() req: any) {
    // Org-level access: scope to the authenticated user's organization (JWT →
    // API key → validated default org UUID). Never trust a client-supplied
    // header, and never fall back to a non-UUID org code (→ 0 ClickHouse rows).
    const organizationId = resolveOrganizationId(req);

    return this.qanService.listQueries({
      organizationId,
      ...dto,
    });
  }

  @Get("filters")
  @ApiOperation({ summary: "Get filter options for QAN sidebar", description: "Returns distinct engines, instances, and agents the user can filter the QAN view by." })
  @ApiResponse({ status: 200, description: "Filter options" })
  @ApiResponse({ status: 400, description: "Invalid query parameters" })
  @RequirePermissions("monitoring:db-qan:read")
  async getFilters(@Query() dto: GetQANFiltersDto, @Req() req: any) {
    // Org-level access: scope to the authenticated user's organization (JWT →
    // API key → validated default org UUID). Never trust a client-supplied
    // header, and never fall back to a non-UUID org code (→ 0 ClickHouse rows).
    const organizationId = resolveOrganizationId(req);

    return this.qanService.getFilterOptions(
      organizationId,
      dto.engines?.length === 1 ? dto.engines[0] : dto.engine,
      dto.instanceId,
      dto.agentId,
      dto.from,
      dto.to,
    );
  }

  @Get(":queryId")
  @ApiOperation({ summary: "Get query detail with examples and time distribution", description: "Returns the normalized text, example queries, and time-series distribution for a single query fingerprint." })
  @ApiParam({ name: "queryId", type: "string", description: "Query fingerprint identifier" })
  @ApiResponse({ status: 200, description: "Query detail" })
  @ApiResponse({ status: 400, description: "Invalid query parameters" })
  @ApiResponse({ status: 404, description: "Query not found" })
  @RequirePermissions("monitoring:db-qan:read")
  async getQueryDetail(
    @Param("queryId") queryId: string,
    @Query() dto: GetQANQueryDetailDto,
    @Req() req: any,
  ) {
    // Org-level access: scope to the authenticated user's organization (JWT →
    // API key → validated default org UUID). Never trust a client-supplied
    // header, and never fall back to a non-UUID org code (→ 0 ClickHouse rows).
    const organizationId = resolveOrganizationId(req);
    // Engine scopes the detail read to the row's exact DBMS — no default:
    // defaulting would silently filter to one engine while merging others.
    const engine = dto.engine;
    const instanceId = dto.instanceId ?? "";
    const from = dto.from ?? new Date(Date.now() - 3600000).toISOString();
    const to = dto.to ?? new Date().toISOString();

    return this.qanService.getQueryDetail(
      organizationId,
      instanceId,
      engine,
      queryId,
      from,
      to,
      dto.agentId,
    );
  }

  @Sse("stream")
  @ApiOperation({ summary: "SSE stream for real-time QAN updates", description: "Server-Sent Events endpoint that re-runs the QAN list query every 5 seconds and pushes the result to subscribed clients." })
  @ApiResponse({ status: 200, description: "SSE stream of QAN updates" })
  @ApiResponse({ status: 400, description: "Invalid query parameters" })
  @RequirePermissions("monitoring:db-qan:read")
  streamQueries(@Query() dto: ListQANQueriesDto, @Req() req: any): Observable<MessageEvent> {
    // Org-level access: scope to the authenticated user's organization (JWT →
    // API key → validated default org UUID). Never trust a client-supplied
    // header, and never fall back to a non-UUID org code (→ 0 ClickHouse rows).
    const organizationId = resolveOrganizationId(req);

    return interval(5000).pipe(
      mergeMap(async () => {
        const result = await this.qanService.listQueries({
          organizationId,
          ...dto,
        });
        return { data: JSON.stringify(result) } as MessageEvent;
      }),
    );
  }
}
