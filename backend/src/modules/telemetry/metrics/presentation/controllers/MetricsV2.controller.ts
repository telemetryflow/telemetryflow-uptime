import { RequirePermissions } from "../../../../auth/decorators/permissions.decorator";
import { ApiKeyReadGuard } from "../../../shared/presentation/guards/ApiKeyRead.guard";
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
  Req,
} from "@nestjs/common";
import { ApiExcludeController, ApiOperation, ApiResponse, ApiTags, ApiQuery } from "@nestjs/swagger";
import { Request } from "express";
import {
  IngestionAuthGuard,
  IngestionAuthenticatedRequest,
} from "@/modules/api-keys/guards/IngestionAuth.guard";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import {
  resolveRollupTable,
  buildTimeConditions,
  buildTimeBucket,
} from "@/shared/clickhouse/resolve-rollup-table";
import { TelemetryStatsService } from "../../../shared/services/TelemetryStats.service";
import { TelemetryTableService } from "../../../shared/services/TelemetryTable.service";
import { TelemetryGraphService } from "../../../shared/services/TelemetryGraph.service";
import { TELEMETRYFLOW_SOFT_LIMIT, TELEMETRYFLOW_HARD_LIMIT } from "@/shared/constants/telemetry-limits";
import { getDbSchemaForTable } from "../../../shared/db-metric-schema";
import { parseClickHouseUtcMs } from "../../../shared/utils/clickhouse-time";

/**
 * MetricsV2Controller
 *
 * Mirrors MetricsController endpoints under /v2/metrics.
 * Authentication is via IngestionAuthGuard (Basic Auth API key).
 * organizationId is resolved from req.apiKey.organizationId (never from a header).
 * Excluded from Swagger UI.
 */
@ApiTags('Metrics')
@ApiExcludeController()
@Controller("v2/metrics")
@UseGuards(IngestionAuthGuard, ApiKeyReadGuard)
@RequirePermissions("telemetry:metrics:read")
export class MetricsV2Controller {
  private readonly logger = new Logger(MetricsV2Controller.name);

  constructor(
    private readonly clickhouseService: ClickHouseService,
    private readonly telemetryStats: TelemetryStatsService,
    private readonly telemetryTable: TelemetryTableService,
    private readonly telemetryGraph: TelemetryGraphService,
  ) {}

  private getOrgId(req: Request): string {
    return requireOrgId(
      (req as Request & { apiKey?: { organizationId?: string } }).apiKey,
    );
  }

  @ApiOperation({ summary: 'Get metric time-series data for graph rendering' })
  @ApiResponse({ status: 200, description: 'Successful response' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get("graph")
  @ApiQuery({ name: "from", required: false, type: String })
  @ApiQuery({ name: "to", required: false, type: String })
  @ApiQuery({ name: "step", required: false, type: Number })
  @ApiQuery({ name: "metricName", required: false, type: String })
  @ApiQuery({ name: "serviceName", required: false, type: String })
  @ApiQuery({ name: "instanceId", required: false, type: String })
  @ApiQuery({ name: "groupBy", required: false, type: String })
  @ApiQuery({ name: "aggregation", required: false, type: String })
  @ApiQuery({ name: "timezone", required: false, type: String, description: "IANA timezone (e.g. Asia/Jakarta)" })
  async getGraph(
    @Req() req: Request,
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
      organizationId: this.getOrgId(req),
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

  @ApiOperation({ summary: 'Get metric percentile time-series data' })
  @ApiResponse({ status: 200, description: 'Successful response' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get("graph/percentiles")
  @ApiQuery({ name: "from", required: false, type: String })
  @ApiQuery({ name: "to", required: false, type: String })
  @ApiQuery({ name: "step", required: false, type: Number })
  @ApiQuery({ name: "metricName", required: false, type: String })
  @ApiQuery({ name: "serviceName", required: false, type: String })
  async getGraphPercentiles(
    @Req() req: Request,
    @Query("from") from?: string,
    @Query("to") to?: string,
    @Query("step") step?: number,
    @Query("metricName") metricName?: string,
    @Query("serviceName") serviceName?: string,
  ) {
    const data = await this.telemetryGraph.queryMetricsPercentiles({
      organizationId: this.getOrgId(req),
      startMs: from ? Number(from) : undefined,
      endMs: to ? Number(to) : undefined,
      stepSeconds: step ? Number(step) : undefined,
      metricName,
      serviceName,
    });
    return { status: "success", data };
  }

  @ApiOperation({ summary: 'Get paginated metrics data table' })
  @ApiResponse({ status: 200, description: 'Successful response' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get("table")
  @ApiQuery({ name: "page", required: false, type: Number })
  @ApiQuery({ name: "pageSize", required: false, type: Number })
  @ApiQuery({ name: "sortBy", required: false, type: String })
  @ApiQuery({ name: "sortOrder", required: false, type: String })
  @ApiQuery({ name: "from", required: false, type: String })
  @ApiQuery({ name: "to", required: false, type: String })
  @ApiQuery({ name: "metricName", required: false, type: String })
  @ApiQuery({ name: "serviceName", required: false, type: String })
  async getTable(
    @Req() req: Request,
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
      organizationId: this.getOrgId(req),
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

  @ApiOperation({ summary: 'Get metric overview statistics' })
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
    const data = await this.telemetryStats.getMetricStats(
      this.getOrgId(req),
      from ? Number(from) : undefined,
      to ? Number(to) : undefined,
    );
    return { status: "success", data };
  }

  @ApiOperation({ summary: 'List all metric names' })
  @ApiResponse({ status: 200, description: 'Successful response' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get()
  async getMetricNames(@Req() req: Request) {
    const names = await this.telemetryStats.getMetricNames(this.getOrgId(req));
    return { status: "success", data: names };
  }

  @ApiOperation({ summary: 'Query metrics with PromQL-style filter expression' })
  @ApiResponse({ status: 200, description: 'Successful response' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Post("query")
  @HttpCode(HttpStatus.OK)
  async queryMetrics(
    @Req() req: Request,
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
    const orgId = this.getOrgId(req);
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
        return { status: "success", data: this.rowsToSeries(rows, true) };
      } catch (err) {
        this.logger.error(`Instant query failed: ${err}`);
        return { status: "error", data: [], error: String(err) };
      }
    }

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
      return { status: "success", data: this.rowsToSeries(rows, false) };
    } catch (err) {
      this.logger.error(`Range query failed: ${err}`);
      return { status: "error", data: [], error: String(err) };
    }
  }

  @ApiOperation({ summary: 'Get metric metadata including type and description' })
  @ApiResponse({ status: 200, description: 'Successful response' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get("metadata")
  @ApiQuery({ name: "metric", required: false, type: String })
  async getMetadata(
    @Req() req: Request,
    @Query("metric") metricName?: string,
  ) {
    const data = await this.telemetryStats.getMetricMetadata(
      this.getOrgId(req),
      metricName,
    );
    return { status: "success", data };
  }

  @ApiOperation({ summary: 'List available metric names for autocomplete' })
  @ApiResponse({ status: 200, description: 'Successful response' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get("names")
  async getNames(@Req() req: Request) {
    const names = await this.telemetryStats.getMetricNames(this.getOrgId(req));
    return { status: "success", data: names };
  }

  @ApiOperation({ summary: 'Get label names and values for a metric' })
  @ApiResponse({ status: 200, description: 'Successful response' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get("labels")
  @ApiQuery({ name: "metric", required: false, type: String })
  async getLabels(
    @Req() req: Request,
    @Query("metric") metricName?: string,
  ) {
    const data = await this.telemetryStats.getMetricLabels(
      this.getOrgId(req),
      metricName,
    );
    return { status: "success", data };
  }

  @ApiOperation({ summary: 'List services emitting metrics' })
  @ApiResponse({ status: 200, description: 'Successful response' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get("services")
  async getServices(@Req() req: Request) {
    const services = await this.telemetryStats.getServiceNames(
      this.getOrgId(req),
    );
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
