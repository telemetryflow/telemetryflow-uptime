import { requireOrgId } from "@/shared/utils/org-resolver";
import {
  Controller,
  Get,
  Post,
  Body,
  Inject,
  Param,
  Query,
  HttpCode,
  HttpStatus,
  UseGuards,
} from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBody,
  ApiBearerAuth,
  ApiQuery,
  ApiParam,
} from "@nestjs/swagger";
import { QueryBus } from "@nestjs/cqrs";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import { TenantContext, TimeRange } from "@/modules/query/domain/value-objects";
import {
  QueryTracesQuery,
  GetTraceByIdQuery,
  GetTraceSummariesQuery,
  GetTraceServiceNamesQuery,
  GetSpanNamesQuery,
} from "@/modules/query/application/queries";
import { CurrentUser } from "@/modules/auth/presentation/decorators/current-user.decorator";
import { AuthenticatedUser } from "@/modules/auth/interfaces/jwt-payload.interface";
import { TelemetryTableService } from "../../../shared/services/TelemetryTable.service";
import { TelemetryGraphService } from "../../../shared/services/TelemetryGraph.service";
import { TelemetryStatsService } from "../../../shared/services/TelemetryStats.service";
import { TRACES_REPOSITORY, ITracesRepository } from "../../domain/repositories/ITracesRepository";
import { TELEMETRYFLOW_SOFT_LIMIT, TELEMETRYFLOW_HARD_LIMIT } from "@/shared/constants/telemetry-limits";

@ApiTags('telemetry/traces')
@ApiBearerAuth('JWT')
@Controller("telemetry/traces")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class TracesController {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly telemetryTable: TelemetryTableService,
    private readonly telemetryGraph: TelemetryGraphService,
    private readonly telemetryStats: TelemetryStatsService,
    @Inject(TRACES_REPOSITORY) private readonly tracesRepo: ITracesRepository,
  ) {}

  /**
   * GET /graph — time-series traces throughput/latency for graph rendering
   * Uses reusable TelemetryGraphService
   */
  @Get("graph")
  @RequirePermissions("telemetry:traces:read")
  @ApiOperation({ summary: "Get traces time-series for graph rendering" })
  @ApiResponse({ status: 200, description: 'Traces time-series data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiQuery({ name: "from", required: false, type: String })
  @ApiQuery({ name: "to", required: false, type: String })
  @ApiQuery({ name: "step", required: false, type: Number })
  @ApiQuery({ name: "groupBy", required: false, type: String })
  @ApiQuery({ name: "aggregation", required: false, type: String })
  @ApiQuery({ name: "serviceName", required: false, type: String })
  @ApiQuery({ name: "spanName", required: false, type: String })
  @ApiQuery({ name: "statusCode", required: false, type: String })
  async getGraph(
    @CurrentUser() user: AuthenticatedUser,
    @Query("from") from?: string,
    @Query("to") to?: string,
    @Query("step") step?: number,
    @Query("groupBy") groupBy?: string,
    @Query("aggregation") aggregation?: string,
    @Query("serviceName") serviceName?: string,
    @Query("spanName") spanName?: string,
    @Query("statusCode") statusCode?: string,
  ) {
    const data = await this.telemetryGraph.queryTracesSeries({
      organizationId: requireOrgId(user),
      startMs: from ? Number(from) : undefined,
      endMs: to ? Number(to) : undefined,
      stepSeconds: step ? Number(step) : undefined,
      groupBy,
      aggregation: aggregation as any,
      serviceName,
      spanName,
      statusCode,
    });
    return { status: "success", data };
  }

  /**
   * GET /graph/latency — traces latency percentiles (p50, p95, p99) over time
   */
  @Get("graph/latency")
  @RequirePermissions("telemetry:traces:read")
  @ApiOperation({ summary: "Get traces latency percentiles for graph" })
  @ApiResponse({ status: 200, description: 'Traces latency percentiles' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiQuery({ name: "from", required: false, type: String })
  @ApiQuery({ name: "to", required: false, type: String })
  @ApiQuery({ name: "step", required: false, type: Number })
  @ApiQuery({ name: "serviceName", required: false, type: String })
  async getGraphLatency(
    @CurrentUser() user: AuthenticatedUser,
    @Query("from") from?: string,
    @Query("to") to?: string,
    @Query("step") step?: number,
    @Query("serviceName") serviceName?: string,
  ) {
    const data = await this.telemetryGraph.queryTracesLatency({
      organizationId: requireOrgId(user),
      startMs: from ? Number(from) : undefined,
      endMs: to ? Number(to) : undefined,
      stepSeconds: step ? Number(step) : undefined,
      serviceName,
    });
    return { status: "success", data };
  }

  /**
   * GET /table — paginated traces data for datatable display
   * Uses reusable TelemetryTableService
   */
  @Get("table")
  @RequirePermissions("telemetry:traces:read")
  @ApiOperation({ summary: "Get paginated traces for datatable" })
  @ApiResponse({ status: 200, description: 'Paginated traces list' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiQuery({ name: "page", required: false, type: Number })
  @ApiQuery({ name: "pageSize", required: false, type: Number })
  @ApiQuery({ name: "sortBy", required: false, type: String })
  @ApiQuery({ name: "sortOrder", required: false, type: String })
  @ApiQuery({ name: "from", required: false, type: String })
  @ApiQuery({ name: "to", required: false, type: String })
  @ApiQuery({ name: "serviceName", required: false, type: String })
  @ApiQuery({ name: "spanName", required: false, type: String })
  @ApiQuery({ name: "statusCode", required: false, type: String })
  @ApiQuery({ name: "minDurationMs", required: false, type: Number })
  @ApiQuery({ name: "maxDurationMs", required: false, type: Number })
  async getTable(
    @CurrentUser() user: AuthenticatedUser,
    @Query("page") page?: number,
    @Query("pageSize") pageSize?: number,
    @Query("sortBy") sortBy?: string,
    @Query("sortOrder") sortOrder?: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
    @Query("serviceName") serviceName?: string,
    @Query("spanName") spanName?: string,
    @Query("statusCode") statusCode?: string,
    @Query("minDurationMs") minDurationMs?: number,
    @Query("maxDurationMs") maxDurationMs?: number,
  ) {
    const data = await this.telemetryTable.queryTracesTable({
      organizationId: requireOrgId(user),
      page: page ? Number(page) : undefined,
      pageSize: pageSize ? Number(pageSize) : undefined,
      sortBy,
      sortOrder: sortOrder as "asc" | "desc" | undefined,
      startMs: from ? Number(from) : undefined,
      endMs: to ? Number(to) : undefined,
      serviceName,
      spanName,
      statusCode,
      minDurationMs: minDurationMs ? Number(minDurationMs) : undefined,
      maxDurationMs: maxDurationMs ? Number(maxDurationMs) : undefined,
    });
    return { status: "success", ...data };
  }

  @Post("otlp")
  @RequirePermissions("telemetry:traces:write")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Ingest traces via OTLP" })
  @ApiResponse({ status: 200, description: 'Traces ingested successfully' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async ingestOTLP(@Body() dto: any) {
    // OTLP ingestion handled by dedicated ingestion pipeline
    return { success: true, received: 0 };
  }

  /**
   * POST /query — query traces via POST body
   * Used by frontend CollectorClient (tracesApi.query)
   */
  @Post("query")
  @RequirePermissions("telemetry:read")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Query traces via POST" })
  @ApiResponse({ status: 200, description: 'Traces list' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async queryPost(
    @CurrentUser() user: AuthenticatedUser,
    @Body()
    body: {
      service?: string;
      operation?: string;
      tags?: Record<string, string>;
      start: number;
      end: number;
      minDuration?: number;
      maxDuration?: number;
      limit?: number;
    },
  ) {
    const tenantContext = TenantContext.create({
      organizationId: requireOrgId(user),
    });
    const timeRange = TimeRange.create(new Date(body.start), new Date(body.end));
    const filter = {
      serviceName: body.service,
      spanName: body.operation,
      statusCode: undefined as "UNSET" | "OK" | "ERROR" | undefined,
      minDurationMs: body.minDuration,
      maxDurationMs: body.maxDuration,
    };
    const effectiveLimit = Math.min(body.limit ?? TELEMETRYFLOW_SOFT_LIMIT, TELEMETRYFLOW_HARD_LIMIT);
    const pagination = { limit: effectiveLimit };
    const result = await this.queryBus.execute(
      new QueryTracesQuery(tenantContext, timeRange, filter, pagination),
    );
    return {
      status: "success",
      data: result?.data || result || [],
      total: result?.total || (Array.isArray(result) ? result.length : 0),
    };
  }

  /**
   * POST /summaries — grouped trace summaries for trace list view
   * Returns traces grouped by trace_id with rootServiceName, durationMs, etc.
   */
  @Post("summaries")
  @RequirePermissions("telemetry:read")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Get trace summaries (grouped by traceId)" })
  @ApiResponse({ status: 200, description: 'Trace summaries' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async querySummaries(
    @CurrentUser() user: AuthenticatedUser,
    @Body()
    body: {
      service?: string;
      operation?: string;
      start: number;
      end: number;
      limit?: number;
    },
  ) {
    const tenantContext = TenantContext.create({
      organizationId: requireOrgId(user),
    });
    const timeRange = TimeRange.create(new Date(body.start), new Date(body.end));
    const filter = body.service ? { serviceName: body.service } : undefined;
    const effectiveLimit = Math.min(body.limit ?? TELEMETRYFLOW_SOFT_LIMIT, TELEMETRYFLOW_HARD_LIMIT);
    const pagination = { limit: effectiveLimit };
    const result = await this.queryBus.execute(
      new GetTraceSummariesQuery(tenantContext, timeRange, filter, pagination),
    );
    return {
      status: "success",
      data: result?.data || [],
      total: result?.total || 0,
    };
  }

  @Get()
  @RequirePermissions("telemetry:read")
  @ApiOperation({ summary: "Query traces" })
  @ApiResponse({ status: 200, description: 'Traces list' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiQuery({ name: "serviceName", required: false, type: String })
  @ApiQuery({ name: "spanName", required: false, type: String })
  @ApiQuery({ name: "statusCode", required: false, type: String })
  @ApiQuery({ name: "minDurationMs", required: false, type: Number })
  @ApiQuery({ name: "maxDurationMs", required: false, type: Number })
  @ApiQuery({ name: "from", required: true, type: String })
  @ApiQuery({ name: "to", required: true, type: String })
  async query(
    @CurrentUser() user: AuthenticatedUser,
    @Query("serviceName") serviceName?: string,
    @Query("spanName") spanName?: string,
    @Query("statusCode") statusCode?: string,
    @Query("minDurationMs") minDurationMs?: number,
    @Query("maxDurationMs") maxDurationMs?: number,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ) {
    const tenantContext = TenantContext.create({
      organizationId: requireOrgId(user),
    });
    // from/to are optional at runtime — default to the last 24h instead of
    // building an Invalid Date that 500s deep in the cache key (staging
    // "Traces not loading" incident, 2026-08-30).
    const timeRange =
      from && to
        ? TimeRange.fromStrings(from, to)
        : TimeRange.lastHours(24);
    const filter = {
      serviceName,
      spanName,
      statusCode: statusCode as "UNSET" | "OK" | "ERROR" | undefined,
      minDurationMs,
      maxDurationMs,
    };
    return this.queryBus.execute(
      new QueryTracesQuery(tenantContext, timeRange, filter),
    );
  }

  @Get("service-map")
  @RequirePermissions("telemetry:read")
  @ApiOperation({ summary: "Get service dependency map" })
  @ApiResponse({ status: 200, description: 'Service dependency map' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiQuery({ name: "from", required: true, type: String })
  @ApiQuery({ name: "to", required: true, type: String })
  async getServiceMap(
    @CurrentUser() user: AuthenticatedUser,
    @Query("from") from: string,
    @Query("to") to: string,
  ) {
    const tenantContext = TenantContext.create({
      organizationId: requireOrgId(user),
    });
    const timeRange = TimeRange.fromStrings(from, to);
    return this.queryBus.execute(
      new GetTraceSummariesQuery(tenantContext, timeRange),
    );
  }

  @Get("latency")
  @RequirePermissions("telemetry:read")
  @ApiOperation({ summary: "Get latency statistics" })
  @ApiResponse({ status: 200, description: 'Latency statistics' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiQuery({ name: "serviceName", required: false, type: String })
  @ApiQuery({ name: "from", required: true, type: String })
  @ApiQuery({ name: "to", required: true, type: String })
  async getLatency(
    @CurrentUser() user: AuthenticatedUser,
    @Query("serviceName") serviceName?: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ) {
    const tenantContext = TenantContext.create({
      organizationId: requireOrgId(user),
    });
    const timeRange = from && to
        ? TimeRange.fromStrings(from, to)
        : TimeRange.lastHours(24);
    const filter = serviceName ? { serviceName } : undefined;
    return this.queryBus.execute(
      new GetTraceSummariesQuery(tenantContext, timeRange, filter),
    );
  }

  @Get("services")
  @RequirePermissions("telemetry:read")
  @ApiOperation({ summary: "Get service names" })
  @ApiResponse({ status: 200, description: 'Service names list' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async getServices(@CurrentUser() user: AuthenticatedUser) {
    const tenantContext = TenantContext.create({
      organizationId: requireOrgId(user),
    });
    const services = await this.queryBus.execute(
      new GetTraceServiceNamesQuery(tenantContext),
    );
    return { status: "success", data: services || [] };
  }

  @Get("services/overview")
  @RequirePermissions("telemetry:traces:read")
  @ApiOperation({ summary: "Get per-service aggregate latency and error stats" })
  @ApiResponse({ status: 200, description: 'Per-service overview: requests, errors, errorRate, p50–p99, avg' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiQuery({ name: "start", required: false, type: String, description: "Start time as ms epoch" })
  @ApiQuery({ name: "end", required: false, type: String, description: "End time as ms epoch" })
  async getServicesOverview(
    @CurrentUser() user: AuthenticatedUser,
    @Query("start") start?: string,
    @Query("end") end?: string,
  ) {
    const orgId = requireOrgId(user);
    const now = Date.now();
    const from = start ? new Date(Number(start)) : new Date(now - 3_600_000);
    const to   = end   ? new Date(Number(end))   : new Date(now);
    const data = await (this.tracesRepo as any).getServicesOverview(orgId, from, to);
    return { status: "success", data: data || [] };
  }

  @Get("operations")
  @RequirePermissions("telemetry:read")
  @ApiOperation({ summary: "Get operations for a service" })
  @ApiResponse({ status: 200, description: 'Operations list' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiQuery({ name: "serviceName", required: true, type: String })
  async getOperations(
    @CurrentUser() user: AuthenticatedUser,
    @Query("serviceName") serviceName: string,
  ) {
    const tenantContext = TenantContext.create({
      organizationId: requireOrgId(user),
    });
    const operations = await this.queryBus.execute(
      new GetSpanNamesQuery(tenantContext, serviceName),
    );
    return { status: "success", data: operations || [] };
  }

  /**
   * GET /monitor/metrics — combined RED metrics (Rate, Error, Duration) per time bucket
   * Used by the frontend Monitor tab (TraceMonitorTab) for time-series charts.
   */
  @Get("monitor/metrics")
  @RequirePermissions("telemetry:traces:read")
  @ApiOperation({ summary: "Get RED monitor metrics for a service" })
  @ApiResponse({ status: 200, description: 'RED monitor metrics' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiQuery({ name: "service", required: true, type: String })
  @ApiQuery({ name: "spanKind", required: false, type: String })
  @ApiQuery({ name: "start", required: true, type: String })
  @ApiQuery({ name: "end", required: true, type: String })
  async getMonitorMetrics(
    @CurrentUser() user: AuthenticatedUser,
    @Query("service") service: string,
    @Query("spanKind") spanKind?: string,
    @Query("start") start?: string,
    @Query("end") end?: string,
  ) {
    const data = await this.telemetryGraph.queryTraceMonitorMetrics({
      organizationId: requireOrgId(user),
      serviceName: service,
      spanKind: spanKind || undefined,
      startMs: start ? Math.floor(Number(start)) : undefined,
      endMs: end ? Math.floor(Number(end)) : undefined,
    });
    return { status: "success", data };
  }

  /**
   * GET /monitor/operations — per-operation RED metrics for a service
   * Used by the frontend Monitor tab (TraceMonitorTab) for the operations table.
   */
  @Get("monitor/operations")
  @RequirePermissions("telemetry:traces:read")
  @ApiOperation({ summary: "Get per-operation monitor metrics for a service" })
  @ApiResponse({ status: 200, description: 'Per-operation monitor metrics' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiQuery({ name: "service", required: true, type: String })
  @ApiQuery({ name: "spanKind", required: false, type: String })
  @ApiQuery({ name: "start", required: true, type: String })
  @ApiQuery({ name: "end", required: true, type: String })
  async getOperationMetrics(
    @CurrentUser() user: AuthenticatedUser,
    @Query("service") service: string,
    @Query("spanKind") spanKind?: string,
    @Query("start") start?: string,
    @Query("end") end?: string,
  ) {
    const data = await this.telemetryGraph.queryTraceOperationMetrics({
      organizationId: requireOrgId(user),
      serviceName: service,
      spanKind: spanKind || undefined,
      startMs: start ? Math.floor(Number(start)) : undefined,
      endMs: end ? Math.floor(Number(end)) : undefined,
    });
    return { status: "success", data };
  }

  /**
   * GET /stats — trace overview statistics
   * Uses reusable TelemetryStatsService (ClickHouse MVs)
   */
  @Get("stats")
  @RequirePermissions("telemetry:traces:read")
  @ApiOperation({ summary: "Get trace overview statistics" })
  @ApiResponse({ status: 200, description: 'Trace statistics' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiQuery({ name: "from", required: false, type: String })
  @ApiQuery({ name: "to", required: false, type: String })
  @ApiQuery({ name: "serviceName", required: false, type: String })
  @ApiQuery({ name: "operationName", required: false, type: String })
  @ApiQuery({ name: "statusCode", required: false, type: String })
  @ApiQuery({ name: "minDuration", required: false, type: String })
  @ApiQuery({ name: "maxDuration", required: false, type: String })
  async getStats(
    @CurrentUser() user: AuthenticatedUser,
    @Query("from") from?: string,
    @Query("to") to?: string,
    @Query("serviceName") serviceName?: string,
    @Query("operationName") operationName?: string,
    @Query("statusCode") statusCode?: string,
    @Query("minDuration") minDuration?: string,
    @Query("maxDuration") maxDuration?: string,
  ) {
    const data = await this.telemetryStats.getTraceStats(
      requireOrgId(user),
      from ? Number(from) : undefined,
      to ? Number(to) : undefined,
      { serviceName, operationName, statusCode, minDuration: minDuration ? Number(minDuration) : undefined, maxDuration: maxDuration ? Number(maxDuration) : undefined },
    );
    return { status: "success", data };
  }

  /**
   * GET /heatmap — latency distribution heatmap data.
   * Must be declared BEFORE /:traceId to avoid being matched as a trace ID.
   */
  @Get("heatmap")
  @RequirePermissions("telemetry:traces:read")
  @ApiOperation({ summary: "Get latency distribution heatmap data" })
  @ApiResponse({ status: 200, description: 'Latency heatmap data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiQuery({ name: "start", required: false, type: String })
  @ApiQuery({ name: "end", required: false, type: String })
  @ApiQuery({ name: "serviceName", required: false, type: String })
  async getHeatmap(
    @CurrentUser() user: AuthenticatedUser,
    @Query("start") start?: string,
    @Query("end") end?: string,
    @Query("serviceName") serviceName?: string,
  ) {
    const data = await this.telemetryGraph.queryTracesHeatmap({
      organizationId: requireOrgId(user),
      startMs: start ? Number(start) : undefined,
      endMs: end ? Number(end) : undefined,
      serviceName,
    });
    return { status: "success", data };
  }

  @Get(":traceId")
  @RequirePermissions("telemetry:read")
  @ApiOperation({ summary: "Get full trace by ID" })
  @ApiResponse({ status: 200, description: 'Trace spans' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiParam({ name: "traceId", description: "Trace ID" })
  async getTrace(
    @CurrentUser() user: AuthenticatedUser,
    @Param("traceId") traceId: string,
  ) {
    const tenantContext = TenantContext.create({
      organizationId: requireOrgId(user),
    });
    const spans = await this.queryBus.execute(
      new GetTraceByIdQuery(tenantContext, traceId),
    );
    return { status: "success", data: spans || [] };
  }
}
