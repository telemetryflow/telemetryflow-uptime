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
import { CacheService } from "@/shared/cache/cache.service";
import { TelemetryTableService } from "../../../shared/services/TelemetryTable.service";
import { TelemetryGraphService } from "../../../shared/services/TelemetryGraph.service";

/**
 * Environment-based max data limit per query.
 *   - PROD / PRODUCTION: 100 000
 *   - Others (staging, dev): 3 000
 */
import { TELEMETRY_SOFT_LIMIT, TELEMETRY_HARD_LIMIT, TELEMETRY_SCAN_LIMIT } from "@/shared/constants/telemetry-limits";

/**
 * LogsV2Controller
 *
 * Mirrors LogsController endpoints under /v2/logs.
 * Authentication is via IngestionAuthGuard (Basic Auth API key).
 * organizationId is resolved from req.apiKey.organizationId (never from a header).
 * Excluded from Swagger UI.
 */
@ApiTags('Logs')
@ApiExcludeController()
@Controller("v2/logs")
@UseGuards(IngestionAuthGuard, ApiKeyReadGuard)
@RequirePermissions("telemetry:logs:read")
export class LogsV2Controller {
  private readonly logger = new Logger(LogsV2Controller.name);

  constructor(
    private readonly clickhouseService: ClickHouseService,
    private readonly cacheService: CacheService,
    private readonly telemetryTable: TelemetryTableService,
    private readonly telemetryGraph: TelemetryGraphService,
  ) {}

  private getOrgId(req: Request): string {
    return requireOrgId(
      (req as Request & { apiKey?: { organizationId?: string } }).apiKey,
    );
  }

  @ApiOperation({ summary: 'Get log volume time-series for graph rendering' })
  @ApiResponse({ status: 200, description: 'Successful response' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get("graph")
  @ApiQuery({ name: "from", required: false, type: String })
  @ApiQuery({ name: "to", required: false, type: String })
  @ApiQuery({ name: "step", required: false, type: Number })
  @ApiQuery({ name: "groupBy", required: false, type: String })
  @ApiQuery({ name: "serviceName", required: false, type: String })
  @ApiQuery({ name: "severity", required: false, type: String })
  @ApiQuery({ name: "query", required: false, type: String })
  async getGraph(
    @Req() req: Request,
    @Query("from") from?: string,
    @Query("to") to?: string,
    @Query("step") step?: number,
    @Query("groupBy") groupBy?: string,
    @Query("serviceName") serviceName?: string,
    @Query("severity") severity?: string,
    @Query("query") query?: string,
  ) {
    const data = await this.telemetryGraph.queryLogsSeries({
      organizationId: this.getOrgId(req),
      startMs: from ? Number(from) : undefined,
      endMs: to ? Number(to) : undefined,
      stepSeconds: step ? Number(step) : undefined,
      groupBy,
      services: serviceName ? [serviceName] : undefined,
      severityLevels: severity ? severity.split(",") : undefined,
      query,
    });
    return { status: "success", data };
  }

  @ApiOperation({ summary: 'Get paginated log entries table' })
  @ApiResponse({ status: 200, description: 'Successful response' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get("table")
  @ApiQuery({ name: "page", required: false, type: Number })
  @ApiQuery({ name: "pageSize", required: false, type: Number })
  @ApiQuery({ name: "sortBy", required: false, type: String })
  @ApiQuery({ name: "sortOrder", required: false, type: String })
  @ApiQuery({ name: "from", required: false, type: String })
  @ApiQuery({ name: "to", required: false, type: String })
  @ApiQuery({ name: "query", required: false, type: String })
  @ApiQuery({ name: "severity", required: false, type: String })
  @ApiQuery({ name: "serviceName", required: false, type: String })
  @ApiQuery({ name: "traceId", required: false, type: String })
  @ApiQuery({ name: "tfql", required: false, type: String })
  async getTable(
    @Req() req: Request,
    @Query("page") page?: number,
    @Query("pageSize") pageSize?: number,
    @Query("sortBy") sortBy?: string,
    @Query("sortOrder") sortOrder?: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
    @Query("query") query?: string,
    @Query("severity") severity?: string,
    @Query("serviceName") serviceName?: string,
    @Query("traceId") traceId?: string,
    @Query("tfql") tfql?: string,
  ) {
    // Parse TFQL into resource attribute filters
    const resourceFilters = tfql ? this.parseTfqlResourceFilters(tfql) : undefined;
    // Extract body search from TFQL (non-resource terms) or use query param
    const bodyQuery = tfql ? this.parseTfqlBodyQuery(tfql) : query;

    const data = await this.telemetryTable.queryLogsTable({
      organizationId: this.getOrgId(req),
      page: page ? Number(page) : undefined,
      pageSize: pageSize ? Number(pageSize) : undefined,
      sortBy,
      sortOrder: sortOrder as "asc" | "desc" | undefined,
      startMs: from ? Number(from) : undefined,
      endMs: to ? Number(to) : undefined,
      query: bodyQuery || undefined,
      severityLevels: severity ? severity.split(",") : undefined,
      services: serviceName ? [serviceName] : undefined,
      traceId,
      resourceFilters,
    });
    return { status: "success", ...data };
  }

  @ApiOperation({ summary: 'Get log overview statistics including error rate and service counts' })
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
    const orgId = this.getOrgId(req);
    const now = Date.now();
    const startMs = from ? Number(from) : now - 3600000;
    const endMs = to ? Number(to) : now;

    const params: Record<string, string> = {
      organizationId: orgId,
      startMs: String(startMs),
      endMs: String(endMs),
    };

    try {
      const client = this.clickhouseService.getClient();
      const logsTable = this.clickhouseService.qualifyTable("logs");

      // Single query replaces 3 serial queries — aggregate by (service_name, severity_text)
      // then derive total, error_count, warn_count, service_count, byService, bySeverity in JS.
      const sql = `
        SELECT service_name, severity_text, count() AS cnt
        FROM ${logsTable}
        WHERE organization_id = {organizationId:String}
          AND timestamp >= fromUnixTimestamp64Milli({startMs:UInt64})
          AND timestamp <= fromUnixTimestamp64Milli({endMs:UInt64})
        GROUP BY service_name, severity_text
      `;
      const result = await client.query({
        query: sql,
        query_params: params,
        format: "JSONEachRow",
      });
      const rows = (await result.json()) as any[];

      let total = 0;
      let errorCount = 0;
      let warnCount = 0;
      const byService: Record<string, number> = {};
      const bySeverity: Record<string, number> = {};

      for (const r of rows) {
        const cnt = Number(r.cnt);
        total += cnt;
        byService[r.service_name] = (byService[r.service_name] || 0) + cnt;
        bySeverity[r.severity_text] = (bySeverity[r.severity_text] || 0) + cnt;
        const sev = (r.severity_text || "").toLowerCase();
        if (sev === "error" || sev === "fatal") errorCount += cnt;
        if (sev === "warn") warnCount += cnt;
      }

      const durationMinutes = Math.max((endMs - startMs) / 60000, 1);

      return {
        status: "success",
        data: {
          totalLogs: total,
          errorCount,
          warnCount,
          serviceCount: Object.keys(byService).length,
          avgRatePerMin: Math.round(total / durationMinutes),
          byService,
          bySeverity,
        },
      };
    } catch (err) {
      this.logger.error(`Stats query failed: ${err}`);
      return {
        status: "success",
        data: {
          totalLogs: 0,
          errorCount: 0,
          warnCount: 0,
          serviceCount: 0,
          avgRatePerMin: 0,
          byService: {},
          bySeverity: {},
        },
      };
    }
  }

  @ApiOperation({ summary: 'Query logs with GET parameters' })
  @ApiResponse({ status: 200, description: 'Successful response' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get()
  @ApiQuery({ name: "from", required: true, type: String })
  @ApiQuery({ name: "to", required: true, type: String })
  @ApiQuery({ name: "serviceName", required: false, type: String })
  @ApiQuery({ name: "severity", required: false, type: String })
  @ApiQuery({ name: "traceId", required: false, type: String })
  @ApiQuery({ name: "query", required: false, type: String })
  @ApiQuery({ name: "limit", required: false, type: Number })
  @ApiQuery({ name: "offset", required: false, type: Number })
  @ApiQuery({ name: "k8sNamespace", required: false, type: String })
  @ApiQuery({ name: "k8sPodName", required: false, type: String })
  @ApiQuery({ name: "k8sContainerName", required: false, type: String })
  @ApiQuery({ name: "k8sClusterId", required: false, type: String })
  @ApiQuery({ name: "k8sNodeName", required: false, type: String })
  @ApiQuery({ name: "k8sDeploymentName", required: false, type: String })
  @ApiQuery({ name: "hostName", required: false, type: String })
  async queryLogsGet(
    @Req() req: Request,
    @Query("from") from: string,
    @Query("to") to: string,
    @Query("serviceName") serviceName?: string,
    @Query("severity") severity?: string,
    @Query("traceId") traceId?: string,
    @Query("query") query?: string,
    @Query("limit") limit?: number,
    @Query("offset") offset?: number,
    @Query("k8sNamespace") k8sNamespace?: string,
    @Query("k8sPodName") k8sPodName?: string,
    @Query("k8sContainerName") k8sContainerName?: string,
    @Query("k8sClusterId") k8sClusterId?: string,
    @Query("k8sNodeName") k8sNodeName?: string,
    @Query("k8sDeploymentName") k8sDeploymentName?: string,
    @Query("hostName") hostName?: string,
  ) {
    return this.queryLogs(req, {
      start: Number(from),
      end: Number(to),
      query: query || undefined,
      services: serviceName ? [serviceName] : undefined,
      severityLevels: severity ? [severity] : undefined,
      traceId: traceId || undefined,
      limit: limit ? Number(limit) : undefined,
      offset: offset ? Number(offset) : undefined,
      k8sNamespace: k8sNamespace || undefined,
      k8sPodName: k8sPodName || undefined,
      k8sContainerName: k8sContainerName || undefined,
      k8sClusterId: k8sClusterId || undefined,
      k8sNodeName: k8sNodeName || undefined,
      k8sDeploymentName: k8sDeploymentName || undefined,
      hostName: hostName || undefined,
    });
  }

  @ApiOperation({ summary: 'Query logs with POST body for flexible filtering' })
  @ApiResponse({ status: 200, description: 'Successful response' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Post("query")
  @HttpCode(HttpStatus.OK)
  async queryLogs(
    @Req() req: Request,
    @Body()
    body: {
      query?: string;
      start: number;
      end: number;
      limit?: number;
      offset?: number;
      severityLevels?: string[];
      services?: string[];
      sources?: string[];
      traceId?: string;
      k8sNamespace?: string;
      k8sPodName?: string;
      k8sContainerName?: string;
      k8sClusterId?: string;
      k8sNodeName?: string;
      k8sDeploymentName?: string;
      hostName?: string;
    },
  ) {
    const orgId = this.getOrgId(req);
    const limit = Math.min(body.limit || 100, TELEMETRY_HARD_LIMIT);
    const offset = body.offset || 0;

    const conditions: string[] = ["organization_id = {organizationId:String}"];
    const params: Record<string, string> = {
      organizationId: orgId,
      startMs: String(body.start),
      endMs: String(body.end),
      limit: String(limit),
      offset: String(offset),
    };

    conditions.push("timestamp >= fromUnixTimestamp64Milli({startMs:UInt64})");
    conditions.push("timestamp <= fromUnixTimestamp64Milli({endMs:UInt64})");

    if (body.query) {
      conditions.push("positionCaseInsensitive(body, {searchQuery:String}) > 0");
      params["searchQuery"] = body.query;
    }

    if (body.severityLevels && body.severityLevels.length > 0) {
      const severityPlaceholders = body.severityLevels
        .map((_, i) => `{sev_${i}:String}`)
        .join(", ");
      conditions.push(`severity_text IN (${severityPlaceholders})`);
      body.severityLevels.forEach((level, i) => {
        params[`sev_${i}`] = level;
      });
    }

    if (body.services && body.services.length > 0) {
      const servicePlaceholders = body.services
        .map((_, i) => `{svc_${i}:String}`)
        .join(", ");
      conditions.push(`service_name IN (${servicePlaceholders})`);
      body.services.forEach((svc, i) => {
        params[`svc_${i}`] = svc;
      });
    }

    if (body.sources && body.sources.length > 0) {
      const sourcePlaceholders = body.sources
        .map((_, i) => `{src_${i}:String}`)
        .join(", ");
      conditions.push(`scope_name IN (${sourcePlaceholders})`);
      body.sources.forEach((src, i) => {
        params[`src_${i}`] = src;
      });
    }

    if (body.traceId) {
      conditions.push("trace_id = {traceId:String}");
      params["traceId"] = body.traceId;
    }

    if (body.k8sNamespace) {
      conditions.push(
        "resource_attributes['k8s.namespace.name'] = {k8sNamespace:String}",
      );
      params["k8sNamespace"] = body.k8sNamespace;
    }

    if (body.k8sPodName) {
      conditions.push(
        "resource_attributes['k8s.pod.name'] = {k8sPodName:String}",
      );
      params["k8sPodName"] = body.k8sPodName;
    }

    if (body.k8sContainerName) {
      conditions.push(
        "resource_attributes['k8s.container.name'] = {k8sContainerName:String}",
      );
      params["k8sContainerName"] = body.k8sContainerName;
    }

    if (body.k8sClusterId) {
      conditions.push(
        "resource_attributes['k8s.cluster.id'] = {k8sClusterId:String}",
      );
      params["k8sClusterId"] = body.k8sClusterId;
    }

    if (body.k8sNodeName) {
      conditions.push(
        "resource_attributes['k8s.node.name'] = {k8sNodeName:String}",
      );
      params["k8sNodeName"] = body.k8sNodeName;
    }

    if (body.k8sDeploymentName) {
      conditions.push(
        "resource_attributes['k8s.deployment.name'] = {k8sDeploymentName:String}",
      );
      params["k8sDeploymentName"] = body.k8sDeploymentName;
    }

    if (body.hostName) {
      conditions.push("resource_attributes['host.name'] = {hostName:String}");
      params["hostName"] = body.hostName;
    }

    const whereClause = conditions.join(" AND ");

    try {
      const client = this.clickhouseService.getClient();
      const logsTable = this.clickhouseService.qualifyTable("logs");

      const countSql = `SELECT count() as total FROM ${logsTable} WHERE ${whereClause}`;
      const countResult = await client.query({
        query: countSql,
        query_params: params,
        format: "JSONEachRow",
      });
      const countRows = (await countResult.json()) as any[];
      const total = Number(countRows[0]?.total) || 0;

      const sql = `
        SELECT
          timestamp,
          observed_timestamp,
          trace_id,
          span_id,
          trace_flags,
          severity_text,
          severity_number,
          service_name,
          body,
          resource_attributes,
          log_attributes,
          scope_name
        FROM ${logsTable}
        WHERE ${whereClause}
        ORDER BY timestamp DESC
        LIMIT {limit:UInt32} OFFSET {offset:UInt32}
      `;

      const result = await client.query({
        query: sql,
        query_params: params,
        format: "JSONEachRow",
      });
      const rows = (await result.json()) as any[];
      const data = rows.map((row: any, idx: number) =>
        this.mapLogRow(row, offset + idx),
      );

      return {
        status: "success",
        data,
        total,
        hasMore: offset + data.length < total,
      };
    } catch (err) {
      this.logger.error(`Query logs failed: ${err}`);
      return {
        status: "error",
        data: [],
        total: 0,
        hasMore: false,
        error: String(err),
      };
    }
  }

  @ApiOperation({ summary: 'Get log volume histogram bucketed by severity over time' })
  @ApiResponse({ status: 200, description: 'Successful response' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Post("volume")
  @HttpCode(HttpStatus.OK)
  async getVolume(
    @Req() req: Request,
    @Body()
    body: {
      start: number;
      end: number;
      interval?: number;
      query?: string;
      serviceName?: string[];
      severity?: string[];
      source?: string[];
    },
  ) {
    const orgId = this.getOrgId(req);
    const intervalMs =
      body.interval ||
      Math.max(Math.floor((body.end - body.start) / 100), 1000);
    const intervalSec = Math.max(Math.floor(intervalMs / 1000), 1);

    const params: Record<string, string> = {
      organizationId: orgId,
      startMs: String(body.start),
      endMs: String(body.end),
    };
    const logsTable = this.clickhouseService.qualifyTable("logs");
    const intervalMs2 = intervalSec * 1000;

    // Build optional filter clauses (parameterized to prevent injection)
    let filterClauses = "";
    if (body.query) {
      params[`body_q`] = body.query;
      filterClauses += ` AND positionCaseInsensitive(body, {body_q:String}) > 0`;
    }
    if (body.serviceName?.length) {
      body.serviceName.forEach((s, i) => { params[`svc_${i}`] = s; });
      filterClauses += ` AND service_name IN (${body.serviceName.map((_, i) => `{svc_${i}:String}`).join(", ")})`;
    }
    if (body.severity?.length) {
      body.severity.forEach((s, i) => { params[`sev_${i}`] = s.toLowerCase(); });
      filterClauses += ` AND lower(severity_text) IN (${body.severity.map((_, i) => `{sev_${i}:String}`).join(", ")})`;
    }
    if (body.source?.length) {
      body.source.forEach((s, i) => { params[`src_${i}`] = s; });
      filterClauses += ` AND scope_name IN (${body.source.map((_, i) => `{src_${i}:String}`).join(", ")})`;
    }

    const sql = `
      SELECT
        intDiv(toUnixTimestamp64Milli(timestamp), ${intervalMs2}) * ${intervalMs2} as ts_ms,
        severity_text,
        count() as count
      FROM ${logsTable}
      WHERE organization_id = {organizationId:String}
        AND timestamp >= fromUnixTimestamp64Milli({startMs:UInt64})
        AND timestamp <= fromUnixTimestamp64Milli({endMs:UInt64})
        ${filterClauses}
      GROUP BY ts_ms, severity_text
      ORDER BY ts_ms ASC
    `;

    try {
      const client = this.clickhouseService.getClient();
      const result = await client.query({
        query: sql,
        query_params: params,
        format: "JSONEachRow",
      });
      const rows = (await result.json()) as any[];

      const bucketMap = new Map<
        number,
        { timestamp: number; count: number; byLevel: Record<string, number> }
      >();

      for (const row of rows) {
        const ts = Number(row.ts_ms);
        if (!bucketMap.has(ts)) {
          bucketMap.set(ts, {
            timestamp: ts,
            count: 0,
            byLevel: {
              trace: 0,
              debug: 0,
              info: 0,
              warn: 0,
              error: 0,
              fatal: 0,
            },
          });
        }
        const bucket = bucketMap.get(ts)!;
        const count = Number(row.count) || 0;
        const level = (row.severity_text || "info").toLowerCase();
        bucket.count += count;
        if (level in bucket.byLevel) {
          bucket.byLevel[level] += count;
        } else {
          bucket.byLevel["info"] += count;
        }
      }

      const data = Array.from(bucketMap.values()).sort(
        (a, b) => a.timestamp - b.timestamp,
      );
      return { status: "success", data };
    } catch (err) {
      this.logger.error(`Volume query failed: ${err}`);
      return { status: "success", data: [] };
    }
  }

  @ApiOperation({ summary: 'List services emitting logs' })
  @ApiResponse({ status: 200, description: 'Successful response' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get("services")
  async getServices(@Req() req: Request) {
    const orgId = this.getOrgId(req);
    const logsTable = this.clickhouseService.qualifyTable("logs");

    const sql = `
      SELECT DISTINCT service_name
      FROM ${logsTable}
      WHERE organization_id = {organizationId:String}
        AND service_name != ''
      ORDER BY service_name
      LIMIT 500
    `;

    try {
      const client = this.clickhouseService.getClient();
      const result = await client.query({
        query: sql,
        query_params: { organizationId: orgId },
        format: "JSONEachRow",
      });
      const rows = (await result.json()) as any[];
      const data = rows.map((r: any) => r.service_name);
      return { status: "success", data };
    } catch (err) {
      this.logger.error(`Services query failed: ${err}`);
      return { status: "success", data: [] };
    }
  }

  @ApiOperation({ summary: 'List log sources (instrumentation scopes)' })
  @ApiResponse({ status: 200, description: 'Successful response' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get("sources")
  async getSources(@Req() req: Request) {
    const orgId = this.getOrgId(req);
    const logsTable = this.clickhouseService.qualifyTable("logs");

    const sql = `
      SELECT DISTINCT scope_name
      FROM ${logsTable}
      WHERE organization_id = {organizationId:String}
        AND timestamp > now64(3) - INTERVAL 7 DAY
      ORDER BY scope_name
      LIMIT 100
    `;

    try {
      const client = this.clickhouseService.getClient();
      const result = await client.query({
        query: sql,
        query_params: { organizationId: orgId },
        format: "JSONEachRow",
      });
      const rows = (await result.json()) as any[];
      const data = rows.map((r: any) => r.scope_name);
      return { status: "success", data };
    } catch (err) {
      this.logger.error(`Sources query failed: ${err}`);
      return { status: "success", data: [] };
    }
  }

  @ApiOperation({ summary: 'Detect recurring log patterns using clustering' })
  @ApiResponse({ status: 200, description: 'Successful response' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get("patterns")
  @ApiQuery({ name: "from", required: false, type: String })
  @ApiQuery({ name: "to", required: false, type: String })
  @ApiQuery({ name: "limit", required: false, type: Number })
  @ApiQuery({ name: "sources", required: false, type: String })
  @ApiQuery({ name: "services", required: false, type: String })
  async getPatterns(
    @Req() req: Request,
    @Query("from") from?: string,
    @Query("to") to?: string,
    @Query("limit") limit?: number,
    @Query("sources") sources?: string,
    @Query("services") services?: string,
  ) {
    const orgId = this.getOrgId(req);
    const now = Date.now();
    const startMs = from ? Number(from) : now - 3600000;
    const endMs = to ? Number(to) : now;
    const maxPatterns = Math.min(Number(limit) || 50, 200);

    // Cache key: quantize time to 5-min buckets so nearby requests share cache
    const startBucket = Math.floor(startMs / 300000);
    const endBucket = Math.floor(endMs / 300000);
    const cacheKey = `logs:patterns:${orgId}:${startBucket}:${endBucket}:${maxPatterns}:${sources || ""}:${services || ""}`;

    try {
      return await this.cacheService.getOrSet(
        cacheKey,
        () => this.executePatternQuery(orgId, startMs, endMs, maxPatterns, sources, services),
        { ttl: 300 },
      );
    } catch (err) {
      this.logger.error(`Patterns query failed: ${err}`);
      return { status: "success", data: [], total: 0 };
    }
  }

  /**
   * Execute the ClickHouse pattern detection query.
   * Separated from getPatterns() to enable caching via CacheService.getOrSet().
   */
  private async executePatternQuery(
    orgId: string,
    startMs: number,
    endMs: number,
    maxPatterns: number,
    sources?: string,
    services?: string,
  ) {
    const params: Record<string, string> = {
      organizationId: orgId,
      startMs: String(startMs),
      endMs: String(endMs),
    };
    const ssFilter = this.buildSourceServiceFilter(sources, services, params);

    const client = this.clickhouseService.getClient();
    const logsTable = this.clickhouseService.qualifyTable("logs");

    // ClickHouse query settings — guard against runaway queries on large datasets.
    // read_overflow_mode: "break" returns partial results instead of erroring when
    // max_rows_to_read is hit — patterns are approximate by nature, so partial is fine.
    // max_rows_to_read = TELEMETRY_SCAN_LIMIT (HARD_LIMIT × 50, env: TELEMETRYFLOW_SCAN_LIMIT_DATA).
    const clickhouse_settings = {
      max_execution_time: 90,
      timeout_overflow_mode: "throw" as const,
      max_rows_to_read: String(TELEMETRY_SCAN_LIMIT),
      read_overflow_mode: "break" as const,
    };

    const totalSql = `
      SELECT count() AS total
      FROM ${logsTable}
      WHERE organization_id = {organizationId:String}
        AND timestamp >= fromUnixTimestamp64Milli({startMs:UInt64})
        AND timestamp <= fromUnixTimestamp64Milli({endMs:UInt64})
        ${ssFilter.clauses}
    `;

    const buckets = 20;
    const rangeMs = Math.max(endMs - startMs, 1);
    const bucketWidth = Math.max(Math.floor(rangeMs / buckets), 1);

    const patternSql = `
      SELECT
        replaceRegexpAll(
          replaceRegexpAll(
            replaceRegexpAll(
              replaceRegexpAll(
                replaceRegexpAll(body,
                  '\\\\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\\\b', '<uuid>'),
                '\\\\b[0-9a-f]{16,}\\\\b', '<hex>'),
              '\\\\b\\\\d{4}-\\\\d{2}-\\\\d{2}[T ]\\\\d{2}:\\\\d{2}:\\\\d{2}[.\\\\d]*\\\\b', '<ts>'),
            '\\\\b\\\\d{1,3}\\\\.\\\\d{1,3}\\\\.\\\\d{1,3}\\\\.\\\\d{1,3}\\\\b', '<ip>'),
          '\\\\b\\\\d+\\\\b', '<*>'
        ) AS pattern,
        any(severity_text) AS level,
        any(service_name) AS service,
        count() AS matches,
        toUnixTimestamp64Milli(min(timestamp)) AS first_seen,
        toUnixTimestamp64Milli(max(timestamp)) AS last_seen,
        groupArray(3)(body) AS examples,
        sumMap(
          [toUInt16(least(intDiv(
            toInt64(toUnixTimestamp64Milli(timestamp)) - toInt64({startMs:UInt64}),
            ${bucketWidth}
          ), ${buckets - 1}))],
          [toUInt32(1)]
        ) AS bucket_map
      FROM ${logsTable}
      WHERE organization_id = {organizationId:String}
        AND timestamp >= fromUnixTimestamp64Milli({startMs:UInt64})
        AND timestamp <= fromUnixTimestamp64Milli({endMs:UInt64})
        ${ssFilter.clauses}
      GROUP BY pattern
      ORDER BY matches DESC
      LIMIT ${maxPatterns}
    `;

    const [totalResult, patternResult] = await Promise.all([
      client.query({
        query: totalSql,
        query_params: params,
        format: "JSONEachRow",
        clickhouse_settings,
      }),
      client.query({
        query: patternSql,
        query_params: params,
        format: "JSONEachRow",
        clickhouse_settings,
      }),
    ]);

    const totalRows = (await totalResult.json()) as any[];
    const totalLogs = Number(totalRows[0]?.total) || 0;
    const rows = (await patternResult.json()) as any[];

    const data = rows.map((r: any) => {
      const histogram = new Array(buckets).fill(0);
      const bm = r.bucket_map;
      if (Array.isArray(bm) && bm.length === 2) {
        const keys = bm[0] || [];
        const vals = bm[1] || [];
        for (let i = 0; i < keys.length; i++) {
          const idx = Number(keys[i]);
          if (idx >= 0 && idx < buckets)
            histogram[idx] = Number(vals[i]) || 0;
        }
      }
      return {
        pattern: r.pattern,
        level: (r.level || "info").toLowerCase(),
        service: r.service || "",
        matches: Number(r.matches),
        percentage:
          totalLogs > 0
            ? Math.round((Number(r.matches) / totalLogs) * 1000) / 10
            : 0,
        firstSeen: Number(r.first_seen),
        lastSeen: Number(r.last_seen),
        examples: r.examples || [],
        histogram,
      };
    });

    return { status: "success", data, total: totalLogs };
  }

  @ApiOperation({ summary: 'Get top recurring error log messages by frequency' })
  @ApiResponse({ status: 200, description: 'Successful response' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get("top-errors")
  @ApiQuery({ name: "from", required: false, type: String })
  @ApiQuery({ name: "to", required: false, type: String })
  @ApiQuery({ name: "limit", required: false, type: Number })
  @ApiQuery({ name: "sources", required: false, type: String })
  @ApiQuery({ name: "services", required: false, type: String })
  async getTopErrors(
    @Req() req: Request,
    @Query("from") from?: string,
    @Query("to") to?: string,
    @Query("limit") limit?: number,
    @Query("sources") sources?: string,
    @Query("services") services?: string,
  ) {
    const orgId = this.getOrgId(req);
    const now = Date.now();
    const startMs = from ? Number(from) : now - 3600000;
    const endMs = to ? Number(to) : now;
    const maxLimit = Math.min(Number(limit) || 10, 50);

    const params: Record<string, string> = {
      organizationId: orgId,
      startMs: String(startMs),
      endMs: String(endMs),
    };
    const ssFilter = this.buildSourceServiceFilter(sources, services, params);

    try {
      const client = this.clickhouseService.getClient();
      const logsTable = this.clickhouseService.qualifyTable("logs");

      const sql = `
        SELECT
          body AS message,
          count() AS count,
          toUnixTimestamp64Milli(min(timestamp)) AS first_seen,
          toUnixTimestamp64Milli(max(timestamp)) AS last_seen,
          groupUniqArray(service_name) AS services
        FROM ${logsTable}
        WHERE organization_id = {organizationId:String}
          AND timestamp >= fromUnixTimestamp64Milli({startMs:UInt64})
          AND timestamp <= fromUnixTimestamp64Milli({endMs:UInt64})
          AND severity_number >= 17
          ${ssFilter.clauses}
        GROUP BY body
        ORDER BY count DESC
        LIMIT ${maxLimit}
      `;

      const result = await client.query({
        query: sql,
        query_params: params,
        format: "JSONEachRow",
      });
      const rows = (await result.json()) as any[];
      const data = rows.map((r: any) => ({
        message: r.message,
        count: Number(r.count),
        firstSeen: Number(r.first_seen),
        lastSeen: Number(r.last_seen),
        services: r.services || [],
      }));

      return { status: "success", data };
    } catch (err) {
      this.logger.error(`Top errors query failed: ${err}`);
      return { status: "success", data: [] };
    }
  }

  @ApiOperation({ summary: 'Get log count and error rate breakdown by service' })
  @ApiResponse({ status: 200, description: 'Successful response' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get("service-breakdown")
  @ApiQuery({ name: "from", required: false, type: String })
  @ApiQuery({ name: "to", required: false, type: String })
  @ApiQuery({ name: "limit", required: false, type: Number })
  @ApiQuery({ name: "sources", required: false, type: String })
  @ApiQuery({ name: "services", required: false, type: String })
  async getServiceBreakdown(
    @Req() req: Request,
    @Query("from") from?: string,
    @Query("to") to?: string,
    @Query("limit") limit?: number,
    @Query("sources") sources?: string,
    @Query("services") services?: string,
  ) {
    const orgId = this.getOrgId(req);
    const now = Date.now();
    const startMs = from ? Number(from) : now - 3600000;
    const endMs = to ? Number(to) : now;
    const maxLimit = Math.min(Number(limit) || 20, 100);

    const params: Record<string, string> = {
      organizationId: orgId,
      startMs: String(startMs),
      endMs: String(endMs),
    };
    const ssFilter = this.buildSourceServiceFilter(sources, services, params);

    try {
      const client = this.clickhouseService.getClient();
      const logsTable = this.clickhouseService.qualifyTable("logs");

      const breakdownSql = `
        SELECT
          service_name AS service,
          count() AS total_logs,
          countIf(severity_number >= 17) AS error_count,
          round(countIf(severity_number >= 17) * 100.0 / count(), 2) AS error_percentage
        FROM ${logsTable}
        WHERE organization_id = {organizationId:String}
          AND timestamp >= fromUnixTimestamp64Milli({startMs:UInt64})
          AND timestamp <= fromUnixTimestamp64Milli({endMs:UInt64})
          ${ssFilter.clauses}
        GROUP BY service_name
        ORDER BY total_logs DESC
        LIMIT ${maxLimit}
      `;

      const breakdownResult = await client.query({
        query: breakdownSql,
        query_params: params,
        format: "JSONEachRow",
      });
      const breakdownRows = (await breakdownResult.json()) as any[];

      if (breakdownRows.length === 0) {
        return { status: "success", data: [] };
      }

      const serviceNames = breakdownRows.map((r: any) => r.service);
      let topErrorMap: Record<string, string> = {};
      try {
        const topErrorSql = `
          SELECT
            service_name AS service,
            body AS top_error,
            count() AS cnt
          FROM ${logsTable}
          WHERE organization_id = {organizationId:String}
            AND timestamp >= fromUnixTimestamp64Milli({startMs:UInt64})
            AND timestamp <= fromUnixTimestamp64Milli({endMs:UInt64})
            AND severity_number >= 17
            AND service_name IN ({serviceNames:Array(String)})
            ${ssFilter.clauses}
          GROUP BY service_name, body
          ORDER BY service_name, cnt DESC
          LIMIT 1 BY service_name
        `;
        const topErrorResult = await client.query({
          query: topErrorSql,
          query_params: { ...params, serviceNames },
          format: "JSONEachRow",
        });
        const topErrorRows = (await topErrorResult.json()) as any[];
        for (const row of topErrorRows) {
          topErrorMap[row.service] = row.top_error;
        }
      } catch {
        // Continue without top errors if subquery fails
      }

      const data = breakdownRows.map((r: any) => ({
        service: r.service,
        totalLogs: Number(r.total_logs),
        errorCount: Number(r.error_count),
        errorPercentage: Number(r.error_percentage),
        topError: topErrorMap[r.service] || "",
      }));

      return { status: "success", data };
    } catch (err) {
      this.logger.error(`Service breakdown query failed: ${err}`);
      return { status: "success", data: [] };
    }
  }

  @ApiOperation({ summary: 'Tail recent logs in near-real-time since a given timestamp' })
  @ApiResponse({ status: 200, description: 'Successful response' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get("tail")
  @ApiQuery({ name: "since", required: false, type: String })
  @ApiQuery({ name: "limit", required: false, type: Number })
  @ApiQuery({ name: "services", required: false, type: String })
  @ApiQuery({ name: "levels", required: false, type: String })
  async tailLogs(
    @Req() req: Request,
    @Query("since") since?: string,
    @Query("limit") limit?: number,
    @Query("services") services?: string,
    @Query("levels") levels?: string,
  ) {
    const orgId = this.getOrgId(req);
    const maxLimit = Math.min(Number(limit) || 50, 200);
    const sinceMs = since ? Number(since) : Date.now() - 10000;

    const conditions: string[] = [
      "organization_id = {organizationId:String}",
      "timestamp > fromUnixTimestamp64Milli({sinceMs:UInt64})",
    ];
    const params: Record<string, string> = {
      organizationId: orgId,
      sinceMs: String(sinceMs),
      maxLimit: String(maxLimit),
    };

    if (services) {
      const svcList = services.split(",").filter(Boolean);
      svcList.forEach((svc, i) => {
        params[`svc_${i}`] = svc;
      });
      const placeholders = svcList
        .map((_, i) => `{svc_${i}:String}`)
        .join(", ");
      conditions.push(`service_name IN (${placeholders})`);
    }

    if (levels) {
      const levelList = levels.split(",").filter(Boolean);
      levelList.forEach((lvl, i) => {
        params[`lvl_${i}`] = lvl;
      });
      const placeholders = levelList
        .map((_, i) => `{lvl_${i}:String}`)
        .join(", ");
      conditions.push(`severity_text IN (${placeholders})`);
    }

    const whereClause = conditions.join(" AND ");
    const logsTable = this.clickhouseService.qualifyTable("logs");

    const sql = `
      SELECT
        timestamp, observed_timestamp, trace_id, span_id, trace_flags,
        severity_text, severity_number, service_name, body,
        resource_attributes, log_attributes
      FROM ${logsTable}
      WHERE ${whereClause}
      ORDER BY timestamp DESC
      LIMIT {maxLimit:UInt32}
    `;

    try {
      const client = this.clickhouseService.getClient();
      const result = await client.query({
        query: sql,
        query_params: params,
        format: "JSONEachRow",
      });
      const rows = (await result.json()) as any[];
      const data = rows
        .map((row: any, idx: number) => this.mapLogRow(row, idx))
        .reverse();
      return { status: "success", data };
    } catch (err) {
      this.logger.error(`Tail query failed: ${err}`);
      return { status: "success", data: [] };
    }
  }

  private mapLogRow(row: any, idx: number) {
    const ts = this.toUnixMs(row.timestamp);
    const obsTs = this.toUnixMs(row.observed_timestamp || row.timestamp);

    const resource: Record<string, string> =
      typeof row.resource_attributes === "object" && row.resource_attributes
        ? { ...row.resource_attributes }
        : {};
    if (row.service_name && !resource["service.name"]) {
      resource["service.name"] = row.service_name;
    }

    const attributes: Record<string, string> =
      typeof row.log_attributes === "object" && row.log_attributes
        ? { ...row.log_attributes }
        : {};

    return {
      id:
        row.trace_id && row.span_id
          ? `${row.trace_id}-${row.span_id}-${ts}`
          : `log-${ts}-${idx}`,
      timestamp: ts,
      observedTimestamp: obsTs,
      severityNumber: Number(row.severity_number) || 9,
      severityText: (row.severity_text || "info").toLowerCase(),
      body: row.body || "",
      attributes,
      resource,
      traceId: row.trace_id || undefined,
      spanId: row.span_id || undefined,
      traceFlags: row.trace_flags ? Number(row.trace_flags) : undefined,
      scopeName: row.scope_name || "",
    };
  }

  /**
   * Build optional WHERE clauses + params for sources/services filtering.
   * Used by analytics endpoints (patterns, top-errors, service-breakdown).
   */
  private buildSourceServiceFilter(
    sources?: string,
    services?: string,
    params?: Record<string, any>,
  ): { clauses: string; params: Record<string, any> } {
    const p = params || {};
    const clauses: string[] = [];

    if (sources) {
      const arr = sources.split(",").filter(Boolean);
      if (arr.length > 0) {
        arr.forEach((s, i) => {
          p[`src_${i}`] = s;
        });
        clauses.push(
          `scope_name IN (${arr.map((_, i) => `{src_${i}:String}`).join(", ")})`,
        );
      }
    }

    if (services) {
      const arr = services.split(",").filter(Boolean);
      if (arr.length > 0) {
        arr.forEach((s, i) => {
          p[`svc_${i}`] = s;
        });
        clauses.push(
          `service_name IN (${arr.map((_, i) => `{svc_${i}:String}`).join(", ")})`,
        );
      }
    }

    return {
      clauses: clauses.length > 0 ? " AND " + clauses.join(" AND ") : "",
      params: p,
    };
  }

  /**
   * Parse TFQL resource attribute filters.
   * TFQL format: "resource.k8s.cluster.id:UUID AND resource.k8s.node.name:name"
   * Maps "resource.X.Y.Z:value" → resource_attributes['X.Y.Z'] = value
   */
  private parseTfqlResourceFilters(
    tfql: string,
  ): Record<string, string> | undefined {
    const filters: Record<string, string> = {};
    // Split on AND (case-insensitive)
    const terms = tfql.split(/\s+AND\s+/i);

    for (const term of terms) {
      const colonIdx = term.indexOf(":");
      if (colonIdx < 0) continue;
      const key = term.substring(0, colonIdx).trim();
      const value = term.substring(colonIdx + 1).trim();
      if (!key || !value) continue;

      // resource.X.Y.Z → resource_attributes['X.Y.Z']
      if (key.startsWith("resource.")) {
        const attrKey = key.substring("resource.".length);
        filters[attrKey] = value;
      }
      // log.X.Y → log_attributes['X.Y']
      // (future: can extend for log_attributes)
    }

    return Object.keys(filters).length > 0 ? filters : undefined;
  }

  /**
   * Extract non-resource body search terms from TFQL.
   * Returns terms that are NOT "resource.*:value" as a body text search.
   */
  private parseTfqlBodyQuery(tfql: string): string | undefined {
    const terms = tfql.split(/\s+AND\s+/i);
    const bodyTerms: string[] = [];

    for (const term of terms) {
      const trimmed = term.trim();
      if (!trimmed) continue;
      // Skip resource filters
      if (trimmed.startsWith("resource.")) continue;
      // Skip attribute filters (key:value pattern with dots)
      if (/^[\w.]+:/.test(trimmed)) continue;
      // Plain text → body search
      bodyTerms.push(trimmed);
    }

    return bodyTerms.length > 0 ? bodyTerms.join(" ") : undefined;
  }

  private toUnixMs(value: any): number {
    if (!value) return Date.now();
    if (typeof value === "string") return new Date(value).getTime();
    if (typeof value === "number") return value < 1e12 ? value * 1000 : value;
    return Date.now();
  }
}
