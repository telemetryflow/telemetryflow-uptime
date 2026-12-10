import { PermissionsGuard } from "../../../../auth/guards/permissions.guard";
import { RequirePermissions } from "../../../../auth/decorators/permissions.decorator";
import { requireOrgId } from "@/shared/utils/org-resolver";
import {
  Controller,
  Get,
  Post,
  Query,
  Body,
  Param,
  UseGuards,
  ParseUUIDPipe,
} from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiQuery,
  ApiParam,
} from "@nestjs/swagger";
import { JwtAuthGuard } from "../../../../auth/guards/jwt-auth.guard";
import { CurrentUser } from "../../../../auth/presentation/decorators/current-user.decorator";
import {
  MetricsAggregationService,
  AggregationInterval,
} from "../../services/MetricsAggregation.service";
import {
  LogsSearchService,
  FullTextSearchOptions,
} from "../../services/LogsSearch.service";
import { TracesAnalysisService } from "../../services/TracesAnalysis.service";

@ApiTags('telemetry/analysis')
@ApiBearerAuth('JWT')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller("telemetry")
export class TelemetryAnalysisController {
  constructor(
    private readonly metricsAggregation: MetricsAggregationService,
    private readonly logsSearch: LogsSearchService,
    private readonly tracesAnalysis: TracesAnalysisService,
  ) {}

  // ============ METRICS AGGREGATION ============

  @Get("metrics/aggregate")
  @RequirePermissions("telemetry:metrics:read")
  @ApiOperation({ summary: "Aggregate metrics over time" })
  @ApiQuery({ name: "metricName", required: true })
  @ApiQuery({
    name: "interval",
    required: false,
    enum: ["1m", "5m", "15m", "1h", "6h", "1d"],
  })
  @ApiQuery({ name: "from", required: true })
  @ApiQuery({ name: "to", required: true })
  @ApiQuery({ name: "includePercentiles", required: false, type: Boolean })
  @ApiResponse({ status: 200, description: "Aggregated metric data" })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async aggregateMetrics(
    @Query("metricName") metricName: string,
    @Query("from") from: string,
    @Query("to") to: string,
    @Query("interval") interval: AggregationInterval = "5m",
    @Query("includePercentiles") includePercentiles?: string,
    @CurrentUser() user?: { organizationId: string },
  ) {
    return this.metricsAggregation.aggregate(
      {
        metricName,
        organizationId: requireOrgId(user),
        from: new Date(from),
        to: new Date(to),
      },
      interval,
      includePercentiles === "true",
    );
  }

  @Get("metrics/histogram")
  @RequirePermissions("telemetry:metrics:read")
  @ApiOperation({ summary: "Get histogram data for a metric" })
  @ApiQuery({ name: "metricName", required: true })
  @ApiQuery({ name: "from", required: true })
  @ApiQuery({ name: "to", required: true })
  @ApiResponse({ status: 200, description: "Histogram data" })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async getHistogram(
    @Query("metricName") metricName: string,
    @Query("from") from: string,
    @Query("to") to: string,
    @CurrentUser() user?: { organizationId: string },
  ) {
    return this.metricsAggregation.getHistogram({
      metricName,
      organizationId: requireOrgId(user),
      from: new Date(from),
      to: new Date(to),
    });
  }

  @Get("metrics/rate")
  @RequirePermissions("telemetry:metrics:read")
  @ApiOperation({ summary: "Calculate rate of change for a counter metric" })
  @ApiQuery({ name: "metricName", required: true })
  @ApiQuery({
    name: "interval",
    required: false,
    enum: ["1m", "5m", "15m", "1h", "6h", "1d"],
  })
  @ApiQuery({ name: "from", required: true })
  @ApiQuery({ name: "to", required: true })
  @ApiResponse({ status: 200, description: "Rate data" })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async getMetricRate(
    @Query("metricName") metricName: string,
    @Query("from") from: string,
    @Query("to") to: string,
    @Query("interval") interval: AggregationInterval = "5m",
    @CurrentUser() user?: { organizationId: string },
  ) {
    return this.metricsAggregation.rate(
      {
        metricName,
        organizationId: requireOrgId(user),
        from: new Date(from),
        to: new Date(to),
      },
      interval,
    );
  }

  @Get("metrics/cardinality")
  @RequirePermissions("telemetry:metrics:read")
  @ApiOperation({ summary: "Get cardinality report for metrics" })
  @ApiResponse({ status: 200, description: "Cardinality report" })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async getCardinality(@CurrentUser() user?: { organizationId: string }) {
    return this.metricsAggregation.getCardinalityReport(
      requireOrgId(user),
    );
  }

  // ============ LOGS FULL-TEXT SEARCH ============

  @Post("logs/fts")
  @RequirePermissions("telemetry:logs:read")
  @ApiOperation({ summary: "Full-text search logs with highlighting" })
  @ApiResponse({ status: 200, description: "Search results with highlights" })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async fullTextSearchLogs(
    @Body()
    body: {
      query: string;
      from: string;
      to: string;
      serviceName?: string;
      severityText?: string;
      highlight?: boolean;
      limit?: number;
      offset?: number;
    },
    @CurrentUser() user?: { organizationId: string },
  ) {
    return this.logsSearch.fullTextSearch({
      query: body.query,
      filter: {
        organizationId: requireOrgId(user),
        from: new Date(body.from),
        to: new Date(body.to),
        serviceName: body.serviceName,
        severityText: body.severityText,
      },
      highlight: body.highlight ?? true,
      limit: body.limit,
      offset: body.offset,
    });
  }

  @Get("logs/context")
  @RequirePermissions("telemetry:logs:read")
  @ApiOperation({ summary: "Get log context (surrounding logs)" })
  @ApiQuery({ name: "timestamp", required: true })
  @ApiQuery({ name: "serviceName", required: false })
  @ApiQuery({ name: "lines", required: false })
  @ApiResponse({ status: 200, description: "Log context" })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async getLogContext(
    @Query("timestamp") timestamp: string,
    @Query("serviceName") serviceName?: string,
    @Query("lines") lines?: string,
    @CurrentUser() user?: { organizationId: string },
  ) {
    return this.logsSearch.getLogContext(
      new Date(timestamp),
      {
        organizationId: requireOrgId(user),
        serviceName,
      },
      lines ? parseInt(lines, 10) : 10,
    );
  }

  @Get("logs/volume")
  @RequirePermissions("telemetry:logs:read")
  @ApiOperation({ summary: "Get log volume histogram" })
  @ApiQuery({ name: "from", required: true })
  @ApiQuery({ name: "to", required: true })
  @ApiQuery({
    name: "interval",
    required: false,
    enum: ["1m", "5m", "15m", "1h", "1d"],
  })
  @ApiResponse({ status: 200, description: "Volume histogram" })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async getLogVolume(
    @Query("from") from: string,
    @Query("to") to: string,
    @Query("interval") interval?: "1m" | "5m" | "15m" | "1h" | "1d",
    @CurrentUser() user?: { organizationId: string },
  ) {
    return this.logsSearch.getVolumeHistogram(
      {
        organizationId: requireOrgId(user),
        from: new Date(from),
        to: new Date(to),
      },
      interval || "5m",
    );
  }

  @Get("logs/aggregate")
  @RequirePermissions("telemetry:logs:read")
  @ApiOperation({ summary: "Aggregate logs by field" })
  @ApiQuery({ name: "from", required: true })
  @ApiQuery({ name: "to", required: true })
  @ApiQuery({ name: "field", required: true })
  @ApiQuery({ name: "limit", required: false })
  @ApiResponse({ status: 200, description: "Aggregation results" })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async aggregateLogs(
    @Query("from") from: string,
    @Query("to") to: string,
    @Query("field") field: string,
    @Query("limit") limit?: string,
    @CurrentUser() user?: { organizationId: string },
  ) {
    return this.logsSearch.aggregateByField(
      {
        organizationId: requireOrgId(user),
        from: new Date(from),
        to: new Date(to),
      },
      field,
      limit ? parseInt(limit, 10) : 10,
    );
  }

  // ============ TRACES ANALYSIS ============

  @Get("traces/latency")
  @RequirePermissions("telemetry:traces:read")
  @ApiOperation({ summary: "Get latency percentiles for traces" })
  @ApiQuery({ name: "from", required: true })
  @ApiQuery({ name: "to", required: true })
  @ApiQuery({ name: "serviceName", required: false })
  @ApiQuery({ name: "spanName", required: false })
  @ApiResponse({ status: 200, description: "Latency percentiles" })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async getLatencyPercentiles(
    @Query("from") from: string,
    @Query("to") to: string,
    @Query("serviceName") serviceName?: string,
    @Query("spanName") spanName?: string,
    @CurrentUser() user?: { organizationId: string },
  ) {
    return this.tracesAnalysis.getLatencyPercentiles({
      organizationId: requireOrgId(user),
      serviceName,
      spanName,
      from: new Date(from),
      to: new Date(to),
    });
  }

  @Get("traces/latency/histogram")
  @RequirePermissions("telemetry:traces:read")
  @ApiOperation({ summary: "Get latency distribution histogram" })
  @ApiQuery({ name: "from", required: true })
  @ApiQuery({ name: "to", required: true })
  @ApiQuery({ name: "serviceName", required: false })
  @ApiResponse({ status: 200, description: "Latency histogram" })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async getLatencyHistogram(
    @Query("from") from: string,
    @Query("to") to: string,
    @Query("serviceName") serviceName?: string,
    @CurrentUser() user?: { organizationId: string },
  ) {
    return this.tracesAnalysis.getLatencyHistogram({
      organizationId: requireOrgId(user),
      serviceName,
      from: new Date(from),
      to: new Date(to),
    });
  }

  @Get("traces/services/latency")
  @RequirePermissions("telemetry:traces:read")
  @ApiOperation({ summary: "Get latency breakdown by service" })
  @ApiQuery({ name: "from", required: true })
  @ApiQuery({ name: "to", required: true })
  @ApiQuery({ name: "groupByOperation", required: false, type: Boolean })
  @ApiResponse({ status: 200, description: "Service latencies" })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async getServiceLatencies(
    @Query("from") from: string,
    @Query("to") to: string,
    @Query("groupByOperation") groupByOperation?: string,
    @CurrentUser() user?: { organizationId: string },
  ) {
    return this.tracesAnalysis.getServiceLatencies(
      requireOrgId(user),
      new Date(from),
      new Date(to),
      groupByOperation === "true",
    );
  }

  @Get("traces/:traceId/flamegraph")
  @RequirePermissions("telemetry:traces:read")
  @ApiOperation({ summary: "Get flamegraph data for a trace" })
  @ApiParam({ name: 'traceId', description: 'Trace ID' })
  @ApiResponse({ status: 200, description: "Flamegraph data" })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async getFlameGraph(
    @Param("traceId") traceId: string,
    @CurrentUser() user?: { organizationId: string },
  ) {
    return this.tracesAnalysis.getFlameGraph(
      traceId,
      requireOrgId(user),
    );
  }

  @Get("traces/:traceId/critical-path")
  @RequirePermissions("telemetry:traces:read")
  @ApiOperation({ summary: "Get critical path through a trace" })
  @ApiParam({ name: 'traceId', description: 'Trace ID' })
  @ApiResponse({ status: 200, description: "Critical path data" })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async getCriticalPath(
    @Param("traceId") traceId: string,
    @CurrentUser() user?: { organizationId: string },
  ) {
    return this.tracesAnalysis.getCriticalPath(
      traceId,
      requireOrgId(user),
    );
  }

  @Get("traces/compare")
  @RequirePermissions("telemetry:traces:read")
  @ApiOperation({ summary: "Compare two traces" })
  @ApiQuery({ name: "traceIdA", required: true })
  @ApiQuery({ name: "traceIdB", required: true })
  @ApiResponse({ status: 200, description: "Trace comparison" })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async compareTraces(
    @Query("traceIdA") traceIdA: string,
    @Query("traceIdB") traceIdB: string,
    @CurrentUser() user?: { organizationId: string },
  ) {
    return this.tracesAnalysis.compareTraces(
      traceIdA,
      traceIdB,
      requireOrgId(user),
    );
  }

  @Get("traces/anomalies")
  @RequirePermissions("telemetry:traces:read")
  @ApiOperation({ summary: "Detect latency anomalies in traces" })
  @ApiQuery({ name: "from", required: true })
  @ApiQuery({ name: "to", required: true })
  @ApiQuery({ name: "serviceName", required: false })
  @ApiQuery({ name: "threshold", required: false })
  @ApiResponse({ status: 200, description: "Anomalous traces" })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async detectAnomalies(
    @Query("from") from: string,
    @Query("to") to: string,
    @Query("serviceName") serviceName?: string,
    @Query("threshold") threshold?: string,
    @CurrentUser() user?: { organizationId: string },
  ) {
    return this.tracesAnalysis.detectAnomalies(
      {
        organizationId: requireOrgId(user),
        serviceName,
        from: new Date(from),
        to: new Date(to),
      },
      threshold ? parseFloat(threshold) : 2,
    );
  }
}
