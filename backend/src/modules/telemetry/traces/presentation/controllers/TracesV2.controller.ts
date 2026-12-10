import { RequirePermissions } from "../../../../auth/decorators/permissions.decorator";
import { ApiKeyReadGuard } from "../../../shared/presentation/guards/ApiKeyRead.guard";
import { requireOrgId } from "@/shared/utils/org-resolver";
import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  HttpCode,
  HttpStatus,
  UseGuards,
  Req,
  Inject,
} from "@nestjs/common";
import { ApiExcludeController, ApiOperation, ApiResponse, ApiTags, ApiQuery, ApiParam } from "@nestjs/swagger";
import { Request } from "express";
import { QueryBus } from "@nestjs/cqrs";
import {
  IngestionAuthGuard,
  IngestionAuthenticatedRequest,
} from "@/modules/api-keys/guards/IngestionAuth.guard";
import { TenantContext, TimeRange } from "@/modules/query/domain/value-objects";
import {
  QueryTracesQuery,
  GetTraceByIdQuery,
  GetTraceSummariesQuery,
  GetTraceServiceNamesQuery,
  GetSpanNamesQuery,
} from "@/modules/query/application/queries";
import { TelemetryTableService } from "../../../shared/services/TelemetryTable.service";
import { TelemetryGraphService } from "../../../shared/services/TelemetryGraph.service";
import { TelemetryStatsService } from "../../../shared/services/TelemetryStats.service";
import { TRACES_REPOSITORY, ITracesRepository } from "../../domain/repositories";
import { TELEMETRYFLOW_SOFT_LIMIT, TELEMETRYFLOW_HARD_LIMIT } from "@/shared/constants/telemetry-limits";

/**
 * TracesV2Controller
 *
 * Mirrors TracesController endpoints under /v2/traces.
 * Authentication is via IngestionAuthGuard (Basic Auth API key).
 * organizationId is resolved from req.apiKey.organizationId (never from a header).
 * Excluded from Swagger UI.
 */
@ApiTags('Traces')
@ApiExcludeController()
@Controller("v2/traces")
@UseGuards(IngestionAuthGuard, ApiKeyReadGuard)
@RequirePermissions("telemetry:traces:read")
export class TracesV2Controller {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly telemetryTable: TelemetryTableService,
    private readonly telemetryGraph: TelemetryGraphService,
    private readonly telemetryStats: TelemetryStatsService,
    @Inject(TRACES_REPOSITORY) private readonly tracesRepo: ITracesRepository,
  ) {}

  private getOrgId(req: Request): string {
    return requireOrgId(
      (req as Request & { apiKey?: { organizationId?: string } }).apiKey,
    );
  }

  /**
   * GET /graph — time-series traces throughput/latency for graph rendering
   */
  @ApiOperation({ summary: 'Get trace throughput time-series for graph rendering' })
  @ApiResponse({ status: 200, description: 'Successful response' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get("graph")
  @ApiQuery({ name: "from", required: false, type: String })
  @ApiQuery({ name: "to", required: false, type: String })
  @ApiQuery({ name: "step", required: false, type: Number })
  @ApiQuery({ name: "groupBy", required: false, type: String })
  @ApiQuery({ name: "aggregation", required: false, type: String })
  @ApiQuery({ name: "serviceName", required: false, type: String })
  @ApiQuery({ name: "spanName", required: false, type: String })
  @ApiQuery({ name: "statusCode", required: false, type: String })
  async getGraph(
    @Req() req: Request,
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
      organizationId: this.getOrgId(req),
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
  @ApiOperation({ summary: 'Get trace latency percentiles (p50, p95, p99) time-series' })
  @ApiResponse({ status: 200, description: 'Successful response' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get("graph/latency")
  @ApiQuery({ name: "from", required: false, type: String })
  @ApiQuery({ name: "to", required: false, type: String })
  @ApiQuery({ name: "step", required: false, type: Number })
  @ApiQuery({ name: "serviceName", required: false, type: String })
  async getGraphLatency(
    @Req() req: Request,
    @Query("from") from?: string,
    @Query("to") to?: string,
    @Query("step") step?: number,
    @Query("serviceName") serviceName?: string,
  ) {
    const data = await this.telemetryGraph.queryTracesLatency({
      organizationId: this.getOrgId(req),
      startMs: from ? Number(from) : undefined,
      endMs: to ? Number(to) : undefined,
      stepSeconds: step ? Number(step) : undefined,
      serviceName,
    });
    return { status: "success", data };
  }

  /**
   * GET /table — paginated traces data for datatable display
   */
  @ApiOperation({ summary: 'Get paginated traces data table' })
  @ApiResponse({ status: 200, description: 'Successful response' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get("table")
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
    @Req() req: Request,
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
      organizationId: this.getOrgId(req),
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

  /**
   * POST /query — query traces via POST body
   */
  @ApiOperation({ summary: 'Query traces with POST body for flexible filtering' })
  @ApiResponse({ status: 200, description: 'Successful response' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Post("query")
  @HttpCode(HttpStatus.OK)
  async queryPost(
    @Req() req: Request,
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
      organizationId: this.getOrgId(req),
    });
    const timeRange = TimeRange.create(new Date(body.start), new Date(body.end));
    const filter = {
      serviceName: body.service,
      spanName: body.operation,
      statusCode: undefined as "UNSET" | "OK" | "ERROR" | undefined,
      minDurationMs: body.minDuration,
      maxDurationMs: body.maxDuration,
    };
    const pagination = body.limit ? { limit: body.limit } : undefined;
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
   */
  @ApiOperation({ summary: 'Get grouped trace summaries for trace list view' })
  @ApiResponse({ status: 200, description: 'Successful response' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Post("summaries")
  @HttpCode(HttpStatus.OK)
  async querySummaries(
    @Req() req: Request,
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
      organizationId: this.getOrgId(req),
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

  @ApiOperation({ summary: 'Query traces with GET parameters' })
  @ApiResponse({ status: 200, description: 'Successful response' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get()
  @ApiQuery({ name: "serviceName", required: false, type: String })
  @ApiQuery({ name: "spanName", required: false, type: String })
  @ApiQuery({ name: "statusCode", required: false, type: String })
  @ApiQuery({ name: "minDurationMs", required: false, type: Number })
  @ApiQuery({ name: "maxDurationMs", required: false, type: Number })
  @ApiQuery({ name: "from", required: true, type: String })
  @ApiQuery({ name: "to", required: true, type: String })
  async query(
    @Req() req: Request,
    @Query("serviceName") serviceName?: string,
    @Query("spanName") spanName?: string,
    @Query("statusCode") statusCode?: string,
    @Query("minDurationMs") minDurationMs?: number,
    @Query("maxDurationMs") maxDurationMs?: number,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ) {
    const tenantContext = TenantContext.create({
      organizationId: this.getOrgId(req),
    });
    const timeRange = from && to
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

  @ApiOperation({ summary: 'Get service dependency map derived from trace data' })
  @ApiResponse({ status: 200, description: 'Successful response' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get("service-map")
  @ApiQuery({ name: "from", required: true, type: String })
  @ApiQuery({ name: "to", required: true, type: String })
  async getServiceMap(
    @Req() req: Request,
    @Query("from") from: string,
    @Query("to") to: string,
  ) {
    const tenantContext = TenantContext.create({
      organizationId: this.getOrgId(req),
    });
    const timeRange = TimeRange.fromStrings(from, to);
    return this.queryBus.execute(
      new GetTraceSummariesQuery(tenantContext, timeRange),
    );
  }

  @ApiOperation({ summary: 'Get trace latency data for a service' })
  @ApiResponse({ status: 200, description: 'Successful response' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get("latency")
  @ApiQuery({ name: "serviceName", required: false, type: String })
  @ApiQuery({ name: "from", required: true, type: String })
  @ApiQuery({ name: "to", required: true, type: String })
  async getLatency(
    @Req() req: Request,
    @Query("serviceName") serviceName?: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ) {
    const tenantContext = TenantContext.create({
      organizationId: this.getOrgId(req),
    });
    const timeRange = from && to
        ? TimeRange.fromStrings(from, to)
        : TimeRange.lastHours(24);
    const filter = serviceName ? { serviceName } : undefined;
    return this.queryBus.execute(
      new GetTraceSummariesQuery(tenantContext, timeRange, filter),
    );
  }

  @ApiOperation({ summary: 'List services with active traces' })
  @ApiResponse({ status: 200, description: 'Successful response' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  /**
   * GET /services/overview — per-service aggregate stats (p50…p99, avg, RPS, error%)
   */
  @ApiOperation({ summary: 'Get per-service aggregate latency and error stats' })
  @ApiResponse({ status: 200, description: 'Successful response' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get("services/overview")
  @ApiQuery({ name: "start", required: false, type: String })
  @ApiQuery({ name: "end", required: false, type: String })
  async getServicesOverview(
    @Req() req: Request,
    @Query("start") start?: string,
    @Query("end") end?: string,
  ) {
    const orgId = this.getOrgId(req);
    const now = Date.now();
    const from = start ? new Date(Number(start)) : new Date(now - 3_600_000);
    const to   = end   ? new Date(Number(end))   : new Date(now);
    const data = await (this.tracesRepo as any).getServicesOverview(orgId, from, to);
    return { status: "success", data: data || [] };
  }

  @Get("services")
  async getServices(@Req() req: Request) {
    const tenantContext = TenantContext.create({
      organizationId: this.getOrgId(req),
    });
    const services = await this.queryBus.execute(
      new GetTraceServiceNamesQuery(tenantContext),
    );
    return { status: "success", data: services || [] };
  }

  @ApiOperation({ summary: 'List span names (operations) for a given service' })
  @ApiResponse({ status: 200, description: 'Successful response' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get("operations")
  @ApiQuery({ name: "serviceName", required: true, type: String })
  async getOperations(
    @Req() req: Request,
    @Query("serviceName") serviceName: string,
  ) {
    const tenantContext = TenantContext.create({
      organizationId: this.getOrgId(req),
    });
    const operations = await this.queryBus.execute(
      new GetSpanNamesQuery(tenantContext, serviceName),
    );
    return { status: "success", data: operations || [] };
  }

  /**
   * GET /monitor/metrics — combined RED metrics per time bucket
   */
  @ApiOperation({ summary: 'Get combined RED (Rate, Errors, Duration) metrics per time bucket' })
  @ApiResponse({ status: 200, description: 'Successful response' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get("monitor/metrics")
  @ApiQuery({ name: "service", required: true, type: String })
  @ApiQuery({ name: "spanKind", required: false, type: String })
  @ApiQuery({ name: "start", required: true, type: String })
  @ApiQuery({ name: "end", required: true, type: String })
  async getMonitorMetrics(
    @Req() req: Request,
    @Query("service") service: string,
    @Query("spanKind") spanKind?: string,
    @Query("start") start?: string,
    @Query("end") end?: string,
  ) {
    const data = await this.telemetryGraph.queryTraceMonitorMetrics({
      organizationId: this.getOrgId(req),
      serviceName: service,
      spanKind: spanKind || undefined,
      startMs: start ? Math.floor(Number(start)) : undefined,
      endMs: end ? Math.floor(Number(end)) : undefined,
    });
    return { status: "success", data };
  }

  /**
   * GET /monitor/operations — per-operation RED metrics for a service
   */
  @ApiOperation({ summary: 'Get per-operation RED metrics for a service' })
  @ApiResponse({ status: 200, description: 'Successful response' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get("monitor/operations")
  @ApiQuery({ name: "service", required: true, type: String })
  @ApiQuery({ name: "spanKind", required: false, type: String })
  @ApiQuery({ name: "start", required: true, type: String })
  @ApiQuery({ name: "end", required: true, type: String })
  async getOperationMetrics(
    @Req() req: Request,
    @Query("service") service: string,
    @Query("spanKind") spanKind?: string,
    @Query("start") start?: string,
    @Query("end") end?: string,
  ) {
    const data = await this.telemetryGraph.queryTraceOperationMetrics({
      organizationId: this.getOrgId(req),
      serviceName: service,
      spanKind: spanKind || undefined,
      startMs: start ? Math.floor(Number(start)) : undefined,
      endMs: end ? Math.floor(Number(end)) : undefined,
    });
    return { status: "success", data };
  }

  /**
   * GET /stats — trace overview statistics
   */
  @ApiOperation({ summary: 'Get trace overview statistics' })
  @ApiResponse({ status: 200, description: 'Successful response' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get("stats")
  @ApiQuery({ name: "from", required: false, type: String })
  @ApiQuery({ name: "to", required: false, type: String })
  async getStats(
    @Req() req: Request,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ) {
    const data = await this.telemetryStats.getTraceStats(
      this.getOrgId(req),
      from ? Number(from) : undefined,
      to ? Number(to) : undefined,
    );
    return { status: "success", data };
  }

  /**
   * GET /heatmap — latency distribution heatmap data.
   * Must be declared BEFORE /:traceId to avoid parameter capture.
   */
  @ApiOperation({ summary: 'Get latency distribution heatmap data' })
  @ApiResponse({ status: 200, description: 'Successful response' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get("heatmap")
  @ApiQuery({ name: "start", required: false, type: String })
  @ApiQuery({ name: "end", required: false, type: String })
  @ApiQuery({ name: "serviceName", required: false, type: String })
  async getHeatmap(
    @Req() req: Request,
    @Query("start") start?: string,
    @Query("end") end?: string,
    @Query("serviceName") serviceName?: string,
  ) {
    const data = await this.telemetryGraph.queryTracesHeatmap({
      organizationId: this.getOrgId(req),
      startMs: start ? Number(start) : undefined,
      endMs: end ? Number(end) : undefined,
      serviceName,
    });
    return { status: "success", data };
  }

  @ApiOperation({ summary: 'Get all spans for a trace by trace ID' })
  @ApiResponse({ status: 200, description: 'Successful response' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get(":traceId")
  @ApiParam({ name: "traceId", description: "Trace ID" })
  async getTrace(
    @Req() req: Request,
    @Param("traceId") traceId: string,
  ) {
    const tenantContext = TenantContext.create({
      organizationId: this.getOrgId(req),
    });
    const spans = await this.queryBus.execute(
      new GetTraceByIdQuery(tenantContext, traceId),
    );
    return { status: "success", data: spans || [] };
  }
}
