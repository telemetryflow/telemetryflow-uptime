import { requireOrgId } from "@/shared/utils/org-resolver";
import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  HttpCode,
  HttpStatus,
  UseGuards,
  Logger,
} from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBody,
  ApiBearerAuth,
  ApiQuery,
} from "@nestjs/swagger";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import { CurrentUser } from "@/modules/auth/presentation/decorators/current-user.decorator";
import { AuthenticatedUser } from "@/modules/auth/interfaces/jwt-payload.interface";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import {
  resolveRollupTable,
  buildTimeConditions,
  buildTimeBucket,
  recommendedStep,
} from "@/shared/clickhouse/resolve-rollup-table";
import { TelemetryStatsService } from "../../../shared/services/TelemetryStats.service";
import { TelemetryTableService } from "../../../shared/services/TelemetryTable.service";
import { TelemetryGraphService } from "../../../shared/services/TelemetryGraph.service";
import { TELEMETRYFLOW_SOFT_LIMIT, TELEMETRYFLOW_HARD_LIMIT } from "@/shared/constants/telemetry-limits";
import { getDbSchemaForTable } from "../../../shared/db-metric-schema";
import { parseClickHouseUtcMs } from "../../../shared/utils/clickhouse-time";

@ApiTags('telemetry/metrics')
@ApiBearerAuth('JWT')
@Controller("telemetry/metrics")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class MetricsController {
  private readonly logger = new Logger(MetricsController.name);

  constructor(
    private readonly clickhouseService: ClickHouseService,
    private readonly telemetryStats: TelemetryStatsService,
    private readonly telemetryTable: TelemetryTableService,
    private readonly telemetryGraph: TelemetryGraphService,
  ) {}

  private getOrgId(user: AuthenticatedUser): string {
    return requireOrgId(user);
  }

  /**
   * GET /graph — time-series metrics data for graph rendering
   * Uses reusable TelemetryGraphService
   */
  @Get("graph")
  @RequirePermissions("telemetry:metrics:read")
  @ApiOperation({ summary: "Get metrics time-series for graph rendering" })
  @ApiResponse({ status: 200, description: 'Metrics time-series data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiQuery({ name: "from", required: false, type: String })
  @ApiQuery({ name: "to", required: false, type: String })
  @ApiQuery({ name: "step", required: false, type: Number })
  @ApiQuery({ name: "metricName", required: false, type: String })
  @ApiQuery({ name: "serviceName", required: false, type: String })
  @ApiQuery({ name: "instanceId", required: false, type: String })
  @ApiQuery({ name: "groupBy", required: false, type: String })
  @ApiQuery({ name: "aggregation", required: false, type: String })
  @ApiQuery({
    name: "timezone",
    required: false,
    type: String,
    description: "IANA timezone (e.g. Asia/Jakarta)",
  })
  async getGraph(
    @CurrentUser() user: AuthenticatedUser,
    @Query("from") from?: string,
    @Query("to") to?: string,
    @Query("step") step?: number,
    @Query("metricName") metricName?: string,
    @Query("serviceName") serviceName?: string,
    @Query("instanceId") instanceId?: string,
    @Query("groupBy") groupBy?: string,
    @Query("aggregation") aggregation?: string,
    @Query("timezone") timezone?: string,
  ) {
    const data = await this.telemetryGraph.queryMetricsSeries({
      organizationId: this.getOrgId(user),
      startMs: from ? Number(from) : undefined,
      endMs: to ? Number(to) : undefined,
      stepSeconds: step ? Number(step) : undefined,
      metricName,
      serviceName,
      instanceId,
      groupBy,
      aggregation: aggregation as any,
      timezone,
    });
    return { status: "success", data };
  }

  /**
   * GET /graph/percentiles — metrics value percentiles (p50, p75, p90, p95, p99) over time
   */
  @Get("graph/percentiles")
  @RequirePermissions("telemetry:metrics:read")
  @ApiOperation({ summary: "Get metrics value percentiles for graph" })
  @ApiResponse({ status: 200, description: 'Metrics percentile data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiQuery({ name: "from", required: false, type: String })
  @ApiQuery({ name: "to", required: false, type: String })
  @ApiQuery({ name: "step", required: false, type: Number })
  @ApiQuery({ name: "metricName", required: false, type: String })
  @ApiQuery({ name: "serviceName", required: false, type: String })
  async getGraphPercentiles(
    @CurrentUser() user: AuthenticatedUser,
    @Query("from") from?: string,
    @Query("to") to?: string,
    @Query("step") step?: number,
    @Query("metricName") metricName?: string,
    @Query("serviceName") serviceName?: string,
  ) {
    const data = await this.telemetryGraph.queryMetricsPercentiles({
      organizationId: this.getOrgId(user),
      startMs: from ? Number(from) : undefined,
      endMs: to ? Number(to) : undefined,
      stepSeconds: step ? Number(step) : undefined,
      metricName,
      serviceName,
    });
    return { status: "success", data };
  }

  /**
   * GET /table — paginated metrics data for datatable display
   * Uses reusable TelemetryTableService
   */
  @Get("table")
  @RequirePermissions("telemetry:metrics:read")
  @ApiOperation({ summary: "Get paginated metrics for datatable" })
  @ApiResponse({ status: 200, description: 'Paginated metrics data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiQuery({ name: "page", required: false, type: Number })
  @ApiQuery({ name: "pageSize", required: false, type: Number })
  @ApiQuery({ name: "sortBy", required: false, type: String })
  @ApiQuery({ name: "sortOrder", required: false, type: String })
  @ApiQuery({ name: "from", required: false, type: String })
  @ApiQuery({ name: "to", required: false, type: String })
  @ApiQuery({ name: "metricName", required: false, type: String })
  @ApiQuery({ name: "serviceName", required: false, type: String })
  async getTable(
    @CurrentUser() user: AuthenticatedUser,
    @Query("page") page?: number,
    @Query("pageSize") pageSize?: number,
    @Query("sortBy") sortBy?: string,
    @Query("sortOrder") sortOrder?: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
    @Query("metricName") metricName?: string,
    @Query("serviceName") serviceName?: string,
  ) {
    const data = await this.telemetryTable.queryMetricsTable({
      organizationId: this.getOrgId(user),
      page: page ? Number(page) : undefined,
      pageSize: pageSize ? Number(pageSize) : undefined,
      sortBy,
      sortOrder: sortOrder as "asc" | "desc" | undefined,
      startMs: from ? Number(from) : undefined,
      endMs: to ? Number(to) : undefined,
      metricName,
      serviceName,
    });
    return { status: "success", ...data };
  }

  /**
   * GET /catalog — per-metric summary (cardinality + last value) for the
   * "Available Metrics" datatable. Aggregated over the selected window.
   */
  @Get("catalog")
  @RequirePermissions("telemetry:metrics:read")
  @ApiOperation({ summary: "Get per-metric catalog (cardinality + last value)" })
  @ApiResponse({ status: 200, description: "Metrics catalog" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Forbidden" })
  @ApiQuery({ name: "from", required: false, type: String })
  @ApiQuery({ name: "to", required: false, type: String })
  @ApiQuery({ name: "serviceName", required: false, type: String })
  async getCatalog(
    @CurrentUser() user: AuthenticatedUser,
    @Query("from") from?: string,
    @Query("to") to?: string,
    @Query("serviceName") serviceName?: string,
  ) {
    const data = await this.telemetryTable.queryMetricsCatalog({
      organizationId: this.getOrgId(user),
      startMs: from ? Number(from) : undefined,
      endMs: to ? Number(to) : undefined,
      serviceName,
    });
    return { status: "success", data };
  }

  /**
   * GET /stats — metrics overview stats (total data points, active series)
   * Uses reusable TelemetryStatsService
   */
  @Get("stats")
  @RequirePermissions("telemetry:metrics:read")
  @ApiOperation({ summary: "Get metrics overview statistics" })
  @ApiResponse({ status: 200, description: 'Metrics statistics' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiQuery({ name: "from", required: false, type: String })
  @ApiQuery({ name: "to", required: false, type: String })
  async getStats(
    @CurrentUser() user: AuthenticatedUser,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ) {
    const orgId = this.getOrgId(user);
    const startMs = from ? Number(from) : undefined;
    const endMs = to ? Number(to) : undefined;
    const data = await this.telemetryStats.getMetricStats(
      orgId,
      startMs,
      endMs,
    );
    return { status: "success", data };
  }

  @Post("otlp")
  @RequirePermissions("telemetry:metrics:write")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Ingest metrics via OTLP" })
  @ApiResponse({ status: 200, description: 'Metrics ingested' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async ingestOTLP(@Body() dto: any) {
    return { status: "success", data: { success: true, received: 0 } };
  }

  /**
   * GET / — return list of metric names
   * Uses reusable TelemetryStatsService
   */
  @Get()
  @RequirePermissions("telemetry:metrics:read")
  @ApiOperation({ summary: "Get available metric names" })
  @ApiResponse({ status: 200, description: 'Available metric names' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async getMetricNames(@CurrentUser() user: AuthenticatedUser) {
    const orgId = this.getOrgId(user);
    const names = await this.telemetryStats.getMetricNames(orgId);
    return { status: "success", data: names };
  }

  /**
   * POST /query — query time-series metric data
   * Body: { query, start, end, step?, instant?, labels? }
   */
  @Post("query")
  @RequirePermissions("telemetry:metrics:read")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Query metrics time-series data" })
  @ApiResponse({ status: 200, description: 'Metrics time-series result' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async queryMetrics(
    @CurrentUser() user: AuthenticatedUser,
    @Body()
    body: {
      query: string;
      start?: number;
      end?: number;
      step?: number;
      time?: number;
      instant?: boolean;
      labels?: Record<string, string>;
    },
  ) {
    const orgId = this.getOrgId(user);
    const params: Record<string, string> = { organizationId: orgId };

    const { metricName, labelMatchers } = this.parseQuery(body.query);

    const now = Date.now();
    const startMs =
      body.start || (body.time ? body.time - 3600000 : now - 3600000);
    const endMs = body.end || body.time || now;
    const stepSeconds =
      body.step || Math.max(Math.floor((endMs - startMs) / 1000 / 250), 15);
    params["startMs"] = String(startMs);
    params["endMs"] = String(endMs);

    // ─── Resolve target table BEFORE building conditions ───────────
    // The generic `metrics` table is the primary source, but metric names can
    // also live in `vm_metrics`, `kubernetes_metrics`, DB monitoring tables, etc.
    const genericTable = this.clickhouseService.qualifyTable("metrics");
    let targetTable = genericTable;
    let useRollup = true;

    if (metricName) {
      const candidateTables = await this.telemetryStats.findMetricTables(
        metricName,
        orgId,
      );
      if (candidateTables.length > 0 && !candidateTables.includes(genericTable)) {
        targetTable = candidateTables[0];
        useRollup = false;
      }
    }

    // Determine schema for the resolved table (DB/cache/queue tables differ)
    const dbSchema = getDbSchemaForTable(targetTable);
    const isDbTable = dbSchema !== null;
    const timeCol = dbSchema?.timeCol ?? "timestamp";
    const metricNameCol = dbSchema?.metricNameCol ?? "metric_name";
    const valueCol = dbSchema?.valueCol ?? "value";
    // Label column: DB schema → dbSchema.labelCol; generic → "metric_attributes";
    // other non-DB (vm_metrics, kubernetes_metrics) → "labels"
    const labelCol = isDbTable
      ? dbSchema!.labelCol
      : targetTable === genericTable
        ? "metric_attributes"
        : "labels";

    // ─── Build WHERE conditions (schema-aware) ─────────────────────
    const conditions: string[] = ["organization_id = {organizationId:String}"];
    conditions.push(
      `${timeCol} >= fromUnixTimestamp64Milli({startMs:UInt64})`,
    );
    conditions.push(
      `${timeCol} <= fromUnixTimestamp64Milli({endMs:UInt64})`,
    );

    if (metricName) {
      conditions.push(`${metricNameCol} = {metricName:String}`);
      params["metricName"] = metricName;
    }

    // Label predicates — skip entirely when the table has no label column
    let labelIdx = 0;
    if (labelCol) {
      for (const { name, op, value } of labelMatchers) {
        const nameParam = `lbl_name_${labelIdx}`;
        const valueParam = `lbl_value_${labelIdx}`;
        params[nameParam] = name;
        params[valueParam] = value;
        if (op === "=") {
          conditions.push(
            `${labelCol}[{${nameParam}:String}] = {${valueParam}:String}`,
          );
        } else if (op === "!=") {
          conditions.push(
            `${labelCol}[{${nameParam}:String}] != {${valueParam}:String}`,
          );
        } else if (op === "=~") {
          conditions.push(
            `match(${labelCol}[{${nameParam}:String}], {${valueParam}:String})`,
          );
        }
        labelIdx++;
      }

      if (body.labels) {
        for (const [key, value] of Object.entries(body.labels)) {
          const nameParam = `lbl_name_${labelIdx}`;
          const valueParam = `lbl_value_${labelIdx}`;
          params[nameParam] = key;
          params[valueParam] = value;
          conditions.push(
            `${labelCol}[{${nameParam}:String}] = {${valueParam}:String}`,
          );
          labelIdx++;
        }
      }
    }

    const whereClause = conditions.join(" AND ");

    // SELECT/GROUP BY helpers for label column
    const labelSelect = labelCol
      ? `${labelCol} as metric_attributes`
      : "map() as metric_attributes";
    const groupByLabel = labelCol ? `, ${labelCol}` : "";

    if (body.instant) {
      const sql = `
        SELECT
          ${metricNameCol} as metric_name,
          ${labelSelect},
          argMax(${valueCol}, ${timeCol}) as value,
          max(${timeCol}) as timestamp
        FROM ${targetTable}
        WHERE ${whereClause}
        GROUP BY metric_name${groupByLabel}
        ORDER BY metric_name
        LIMIT ${TELEMETRYFLOW_SOFT_LIMIT}
      `;

      try {
        const client = this.clickhouseService.getClient();
        const result = await client.query({
          query: sql,
          query_params: params,
          format: "JSONEachRow",
        });
        const rows = (await result.json()) as any[];
        const series = this.rowsToSeries(rows, true);
        return { status: "success", data: series };
      } catch (err) {
        this.logger.error(`Instant query failed: ${err}`);
        return { status: "error", data: [], error: String(err) };
      }
    }

    // Range query needs label-level series resolution (metric_attributes in GROUP BY).
    // When no label matchers are present, route through MV for aggregated view.
    const hasLabelFilters = labelIdx > 0;

    let sql: string;
    if (hasLabelFilters || !useRollup) {
      sql = `
        SELECT
          toStartOfInterval(${timeCol}, INTERVAL ${stepSeconds} SECOND) as ts,
          ${metricNameCol} as metric_name,
          ${labelSelect},
          avg(${valueCol}) as value
        FROM ${targetTable}
        WHERE ${whereClause}
        GROUP BY ts, metric_name${groupByLabel}
        ORDER BY ts ASC
        LIMIT ${TELEMETRYFLOW_SOFT_LIMIT}
      `;
    } else {
      const rollup = resolveRollupTable("metrics", stepSeconds);
      const [mvTimeFrom, mvTimeTo] = buildTimeConditions(rollup);
      const timeBucketExpr = buildTimeBucket(rollup, stepSeconds);
      // Rebuild conditions with MV-compatible time column
      const mvConditions = [
        "organization_id = {organizationId:String}",
        mvTimeFrom,
        mvTimeTo,
      ];
      if (metricName) mvConditions.push("metric_name = {metricName:String}");
      const mvWhere = mvConditions.join(" AND ");
      const aggExpr = rollup.isMaterializedView
        ? "avgMerge(avg_value)"
        : "avg(value)";

      sql = `
        SELECT
          ${timeBucketExpr},
          metric_name,
          map() as metric_attributes,
          ${aggExpr} as value
        FROM ${this.clickhouseService.qualifyTable(rollup.table)}
        WHERE ${mvWhere}
        GROUP BY ts, metric_name
        ORDER BY ts ASC
        LIMIT ${TELEMETRYFLOW_SOFT_LIMIT}
      `;
    }

    try {
      const client = this.clickhouseService.getClient();
      const result = await client.query({
        query: sql,
        query_params: params,
        format: "JSONEachRow",
      });
      const rows = (await result.json()) as any[];
      const series = this.rowsToSeries(rows, false);
      return { status: "success", data: series };
    } catch (err) {
      this.logger.error(`Range query failed: ${err}`);
      return { status: "error", data: [], error: String(err) };
    }
  }

  /**
   * GET /metadata — metric metadata (type, unit, help)
   * Uses reusable TelemetryStatsService
   */
  @Get("metadata")
  @RequirePermissions("telemetry:metrics:read")
  @ApiOperation({ summary: "Get metric metadata" })
  @ApiResponse({ status: 200, description: 'Metric metadata' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiQuery({ name: "metric", required: false, type: String })
  async getMetadata(
    @CurrentUser() user: AuthenticatedUser,
    @Query("metric") metricName?: string,
  ) {
    const orgId = this.getOrgId(user);
    const data = await this.telemetryStats.getMetricMetadata(orgId, metricName);
    return { status: "success", data };
  }

  /**
   * GET /names — alias for GET /
   */
  @Get("names")
  @RequirePermissions("telemetry:metrics:read")
  @ApiOperation({ summary: "Get metric names" })
  @ApiResponse({ status: 200, description: 'Metric names' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async getNames(@CurrentUser() user: AuthenticatedUser) {
    const orgId = this.getOrgId(user);
    const names = await this.telemetryStats.getMetricNames(orgId);
    return { status: "success", data: names };
  }

  /**
   * GET /labels — label names and values for a metric
   * Uses reusable TelemetryStatsService
   */
  @Get("labels")
  @RequirePermissions("telemetry:metrics:read")
  @ApiOperation({ summary: "Get metric labels and values" })
  @ApiResponse({ status: 200, description: 'Metric labels' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiQuery({ name: "metric", required: false, type: String })
  async getLabels(
    @CurrentUser() user: AuthenticatedUser,
    @Query("metric") metricName?: string,
  ) {
    const orgId = this.getOrgId(user);
    const data = await this.telemetryStats.getMetricLabels(orgId, metricName);
    return { status: "success", data };
  }

  /**
   * GET /services — distinct service names
   * Uses reusable TelemetryStatsService
   */
  @Get("services")
  @RequirePermissions("telemetry:metrics:read")
  @ApiOperation({ summary: "Get service names" })
  @ApiResponse({ status: 200, description: 'Service names' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async getServices(@CurrentUser() user: AuthenticatedUser) {
    const orgId = this.getOrgId(user);
    const services = await this.telemetryStats.getServiceNames(orgId);
    return { status: "success", data: services };
  }

  private parseQuery(query: string): {
    metricName: string;
    labelMatchers: { name: string; op: string; value: string }[];
  } {
    const labelMatchers: { name: string; op: string; value: string }[] = [];

    const match = query.match(/^([a-zA-Z_:][a-zA-Z0-9_:]*)\{(.+)\}$/);
    if (match) {
      const metricName = match[1];
      const labelsStr = match[2];

      const labelRegex = /(\w+)\s*(!=|=~|=)\s*"([^"]*)"/g;
      let m: RegExpExecArray | null;
      while ((m = labelRegex.exec(labelsStr)) !== null) {
        labelMatchers.push({ name: m[1], op: m[2], value: m[3] });
      }

      return { metricName, labelMatchers };
    }

    return { metricName: query.trim(), labelMatchers };
  }

  private rowsToSeries(
    rows: any[],
    instant: boolean,
  ): {
    metric: string;
    labels: Record<string, string>;
    values: { timestamp: number; value: number }[];
  }[] {
    const seriesMap = new Map<
      string,
      {
        metric: string;
        labels: Record<string, string>;
        values: { timestamp: number; value: number }[];
      }
    >();

    for (const row of rows) {
      const attrs: Record<string, string> =
        typeof row.metric_attributes === "object" && row.metric_attributes
          ? row.metric_attributes
          : {};
      const seriesKey = `${row.metric_name}|${JSON.stringify(attrs)}`;

      if (!seriesMap.has(seriesKey)) {
        seriesMap.set(seriesKey, {
          metric: row.metric_name,
          labels: attrs,
          values: [],
        });
      }

      const ts = instant ? row.timestamp : row.ts;
      const timestamp = parseClickHouseUtcMs(ts);

      seriesMap.get(seriesKey)!.values.push({
        timestamp,
        value: Number(row.value) || 0,
      });
    }

    return Array.from(seriesMap.values());
  }
}
