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
import { CacheService } from "@/shared/cache/cache.service";
import { TelemetryTableService } from "../../../shared/services/TelemetryTable.service";
import { TelemetryGraphService } from "../../../shared/services/TelemetryGraph.service";
import { QueryParserService } from "@/modules/query/application/services";
import { QueryDialect } from "@/modules/query/domain/types/tfql.types";

/**
 * Environment-based max data limit per query.
 *   - PROD / PRODUCTION: 100 000
 *   - Others (staging, dev): 3 000
 */
const TELEMETRY_SOFT_LIMIT = parseInt(process.env.TELEMETRYFLOW_LIMIT_DATA || '50000', 10);
const TELEMETRY_HARD_LIMIT = parseInt(process.env.TELEMETRYFLOW_LIMIT_DATA_MAX || '100000', 10);

@ApiTags('telemetry/logs')
@ApiBearerAuth('JWT')
@Controller("telemetry/logs")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class LogsController {
  private readonly logger = new Logger(LogsController.name);

  constructor(
    private readonly clickhouseService: ClickHouseService,
    private readonly cacheService: CacheService,
    private readonly telemetryTable: TelemetryTableService,
    private readonly telemetryGraph: TelemetryGraphService,
    private readonly queryParser: QueryParserService,
  ) {}

  private getOrgId(user: AuthenticatedUser): string {
    return requireOrgId(user);
  }

  /**
   * Parse `body.rawQuery` (any supported dialect) into a structured filter and
   * merge the results into the body fields consumed by the SQL builder below.
   * Explicit body fields always WIN — parsed values only fill empty fields.
   */
  private mergeRawQueryIntoBody(body: {
    query?: string;
    rawQuery?: string;
    dialect?: string;
    severityLevels?: string[];
    services?: string[];
    traceId?: string;
    k8sNamespace?: string;
    k8sPodName?: string;
    k8sContainerName?: string;
    k8sClusterId?: string;
    k8sNodeName?: string;
    k8sDeploymentName?: string;
    hostName?: string;
    uptimeMonitorId?: string;
    uptimeMonitorName?: string;
  }): void {
    const dialect = body.dialect as QueryDialect | undefined;
    let parsed: ReturnType<typeof this.queryParser.parseToLogsFilter>;
    try {
      parsed = this.queryParser.parseToLogsFilter(body.rawQuery as string, dialect);
    } catch (err) {
      // A malformed query must never 500 the whole request (which blanks the
      // table). Fall back to a plain body-text search on the raw string.
      this.logger.warn(
        `rawQuery parse failed (${dialect ?? "auto"}): ${err instanceof Error ? err.message : String(err)}`,
      );
      if (!body.query) body.query = String(body.rawQuery);
      return;
    }

    // Full-text body search
    if (!body.query && parsed.query) {
      body.query = parsed.query;
    }

    // Services (explicit body wins)
    if (!body.services || body.services.length === 0) {
      const services = parsed.serviceNames
        ? [...parsed.serviceNames]
        : parsed.serviceName
          ? [parsed.serviceName]
          : [];
      if (services.length > 0) body.services = services;
    }

    // Severity levels (explicit body wins)
    if (!body.severityLevels || body.severityLevels.length === 0) {
      const severities = parsed.severityTexts
        ? [...parsed.severityTexts]
        : parsed.severityText
          ? [parsed.severityText]
          : [];
      if (severities.length > 0) body.severityLevels = severities;
    }

    // Trace ID
    if (!body.traceId && parsed.traceId) {
      body.traceId = parsed.traceId;
    }

    // Log/resource attributes → known k8s + host body fields
    if (parsed.logAttributes) {
      for (const [rawKey, rawValue] of Object.entries(parsed.logAttributes)) {
        const bodyKey = this.mapAttributeKeyToBodyField(rawKey);
        if (bodyKey && !body[bodyKey]) {
          body[bodyKey] = String(rawValue);
        }
      }
    }
  }

  /**
   * Map a log/resource attribute key (dotted OR underscored, case-insensitive)
   * to its corresponding body field. Returns undefined for unknown keys.
   */
  private mapAttributeKeyToBodyField(
    key: string,
  ):
    | "k8sNamespace"
    | "k8sPodName"
    | "k8sContainerName"
    | "k8sClusterId"
    | "k8sNodeName"
    | "k8sDeploymentName"
    | "hostName"
    | "uptimeMonitorId"
    | "uptimeMonitorName"
    | undefined {
    // TFQL keeps the full dotted path (e.g. `resource.host.name`); strip a
    // leading `resource.` so canonical attribute names resolve.
    const normalized = key
      .toLowerCase()
      .replace(/_/g, ".")
      .replace(/^resource\./, "");
    if (normalized === "k8s.namespace" || normalized === "k8s.namespace.name") {
      return "k8sNamespace";
    }
    if (normalized === "k8s.pod" || normalized === "k8s.pod.name") {
      return "k8sPodName";
    }
    if (normalized === "k8s.container" || normalized === "k8s.container.name") {
      return "k8sContainerName";
    }
    if (normalized === "k8s.cluster" || normalized === "k8s.cluster.uid" || normalized === "k8s.cluster.id") {
      return "k8sClusterId";
    }
    if (normalized === "k8s.node" || normalized === "k8s.node.name") {
      return "k8sNodeName";
    }
    if (normalized === "k8s.deployment" || normalized === "k8s.deployment.name") {
      return "k8sDeploymentName";
    }
    if (normalized === "host.name" || normalized === "hostname") {
      return "hostName";
    }
    // Uptime monitor (stored key uses an underscore: uptime.monitor_id →
    // normalized to uptime.monitor.id here; the real CH key is restored via
    // RESOURCE_ATTR_COLUMN below).
    if (normalized === "uptime.monitor.id" || normalized === "uptime.monitorid") {
      return "uptimeMonitorId";
    }
    if (
      normalized === "uptime.monitor.name" ||
      normalized === "uptime.monitorname" ||
      normalized === "uptime.monitor"
    ) {
      return "uptimeMonitorName";
    }
    return undefined;
  }

  /** ClickHouse resource_attributes column key for each known body field. */
  private static readonly RESOURCE_ATTR_COLUMN: Record<string, string> = {
    k8sNamespace: "k8s.namespace.name",
    k8sPodName: "k8s.pod.name",
    k8sContainerName: "k8s.container.name",
    k8sClusterId: "k8s.cluster.id",
    k8sNodeName: "k8s.node.name",
    k8sDeploymentName: "k8s.deployment.name",
    hostName: "host.name",
    uptimeMonitorId: "uptime.monitor_id",
    uptimeMonitorName: "uptime.monitor_name",
  };

  /**
   * Parse a raw dialect query (TFQL/PromQL/ES/…) into the structured filters
   * shared by the volume + stats aggregation endpoints: body full-text search,
   * service names, severities, and resource_attributes (k8s.* / host.name).
   * Returns everything as plain values so each endpoint can merge them (explicit
   * request fields always WIN over parsed ones).
   */
  private parseRawQueryForAggregation(
    rawQuery: string,
    dialect?: string,
  ): {
    bodyQuery?: string;
    serviceNames?: string[];
    severities?: string[];
    resourceAttrs: Record<string, string>;
  } {
    let parsed: ReturnType<typeof this.queryParser.parseToLogsFilter>;
    try {
      parsed = this.queryParser.parseToLogsFilter(
        rawQuery,
        dialect as QueryDialect | undefined,
      );
    } catch (err) {
      // Malformed query → degrade to a plain body-text search, never 500.
      this.logger.warn(
        `aggregation rawQuery parse failed (${dialect ?? "auto"}): ${err instanceof Error ? err.message : String(err)}`,
      );
      return { bodyQuery: rawQuery, resourceAttrs: {} };
    }
    const resourceAttrs: Record<string, string> = {};
    if (parsed.logAttributes) {
      for (const [rawKey, rawValue] of Object.entries(parsed.logAttributes)) {
        const bodyKey = this.mapAttributeKeyToBodyField(rawKey);
        const column = bodyKey
          ? LogsController.RESOURCE_ATTR_COLUMN[bodyKey]
          : undefined;
        if (column) resourceAttrs[column] = String(rawValue);
      }
    }
    const serviceNames = parsed.serviceNames
      ? [...parsed.serviceNames]
      : parsed.serviceName
        ? [parsed.serviceName]
        : undefined;
    const severities = parsed.severityTexts
      ? [...parsed.severityTexts]
      : parsed.severityText
        ? [parsed.severityText]
        : undefined;
    return {
      bodyQuery: parsed.query,
      serviceNames,
      severities,
      resourceAttrs,
    };
  }

  /**
   * Append parameterized `resource_attributes['key'] = {param:String}` clauses
   * for each entry in `resourceAttrs`, registering the params. Returns the SQL
   * fragment (leading ` AND ...`). Shared by volume + stats.
   */
  private appendResourceAttrClauses(
    resourceAttrs: Record<string, string>,
    params: Record<string, string>,
  ): string {
    let clauses = "";
    let i = 0;
    for (const [column, value] of Object.entries(resourceAttrs)) {
      const paramName = `rattr_${i++}`;
      clauses += ` AND resource_attributes['${column}'] = {${paramName}:String}`;
      params[paramName] = value;
    }
    return clauses;
  }

  /**
   * GET /graph — time-series logs volume for graph rendering
   * Uses reusable TelemetryGraphService
   */
  @Get("graph")
  @RequirePermissions("telemetry:logs:read")
  @ApiOperation({ summary: "Get logs time-series for graph rendering" })
  @ApiResponse({ status: 200, description: 'Logs time-series data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiQuery({ name: "from", required: false, type: String })
  @ApiQuery({ name: "to", required: false, type: String })
  @ApiQuery({ name: "step", required: false, type: Number })
  @ApiQuery({ name: "groupBy", required: false, type: String })
  @ApiQuery({ name: "serviceName", required: false, type: String })
  @ApiQuery({ name: "severity", required: false, type: String })
  @ApiQuery({ name: "query", required: false, type: String })
  async getGraph(
    @CurrentUser() user: AuthenticatedUser,
    @Query("from") from?: string,
    @Query("to") to?: string,
    @Query("step") step?: number,
    @Query("groupBy") groupBy?: string,
    @Query("serviceName") serviceName?: string,
    @Query("severity") severity?: string,
    @Query("query") query?: string,
  ) {
    const data = await this.telemetryGraph.queryLogsSeries({
      organizationId: this.getOrgId(user),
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

  /**
   * GET /table — paginated logs data for datatable display
   * Uses reusable TelemetryTableService
   */
  @Get("table")
  @RequirePermissions("telemetry:logs:read")
  @ApiOperation({ summary: "Get paginated logs for datatable" })
  @ApiResponse({ status: 200, description: 'Paginated logs data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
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
    @CurrentUser() user: AuthenticatedUser,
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
    // Parse TFQL resource attribute filters
    const resourceFilters = tfql ? this.parseTfqlResourceFilters(tfql) : undefined;
    const bodyQuery = tfql ? this.parseTfqlBodyQuery(tfql) : query;

    const data = await this.telemetryTable.queryLogsTable({
      organizationId: this.getOrgId(user),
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

  /**
   * GET /stats — log overview statistics
   * Used by stat panel cards on the Logs page
   */
  @Get("stats")
  @RequirePermissions("telemetry:logs:read")
  @ApiOperation({ summary: "Get log statistics" })
  @ApiResponse({ status: 200, description: 'Log statistics' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiQuery({ name: "from", required: false, type: String })
  @ApiQuery({ name: "to", required: false, type: String })
  @ApiQuery({ name: "query", required: false, type: String })
  @ApiQuery({ name: "serviceName", required: false, type: String })
  @ApiQuery({ name: "severity", required: false, type: String })
  @ApiQuery({ name: "source", required: false, type: String })
  @ApiQuery({ name: "tfql", required: false, type: String })
  @ApiQuery({ name: "dialect", required: false, type: String })
  async getStats(
    @CurrentUser() user: AuthenticatedUser,
    @Query("from") from?: string,
    @Query("to") to?: string,
    @Query("query") query?: string,
    @Query("serviceName") serviceName?: string,
    @Query("severity") severity?: string,
    @Query("source") source?: string,
    @Query("tfql") tfql?: string,
    @Query("dialect") dialect?: string,
  ) {
    const orgId = this.getOrgId(user);
    const now = Date.now();
    const startMs = from ? Number(from) : now - 3600000;
    const endMs = to ? Number(to) : now;

    const params: Record<string, string> = {
      organizationId: orgId,
      startMs: String(startMs),
      endMs: String(endMs),
    };

    // Decompose a raw dialect query (TFQL/PromQL/…) into structured filters so
    // ANY resource field (service, severity, k8s.*, host.name) filters the
    // stats the same way it filters the logs table. Explicit query params win.
    let resolvedQuery = query;
    let resolvedServiceName = serviceName;
    let resolvedSeverity = severity;
    let resourceAttrs: Record<string, string> = {};
    if (tfql && tfql.trim()) {
      const parsed = this.parseRawQueryForAggregation(tfql, dialect);
      if (!resolvedQuery && parsed.bodyQuery) resolvedQuery = parsed.bodyQuery;
      if (!resolvedServiceName && parsed.serviceNames?.length)
        resolvedServiceName = parsed.serviceNames.join(",");
      if (!resolvedSeverity && parsed.severities?.length)
        resolvedSeverity = parsed.severities.join(",");
      resourceAttrs = parsed.resourceAttrs;
    }

    // Build optional filter clauses (parameterized)
    let filterClauses = "";
    if (resolvedQuery) {
      params.body_q = resolvedQuery;
      filterClauses += ` AND positionCaseInsensitive(body, {body_q:String}) > 0`;
    }
    filterClauses += this.appendResourceAttrClauses(resourceAttrs, params);
    if (resolvedServiceName) {
      const svcs = resolvedServiceName.split(",").filter(Boolean);
      svcs.forEach((s, i) => { params[`svc_${i}`] = s; });
      filterClauses += ` AND service_name IN (${svcs.map((_, i) => `{svc_${i}:String}`).join(", ")})`;
    }
    if (resolvedSeverity) {
      const sevs = resolvedSeverity.split(",").filter(Boolean);
      sevs.forEach((s, i) => { params[`sev_${i}`] = s.toLowerCase(); });
      filterClauses += ` AND lower(severity_text) IN (${sevs.map((_, i) => `{sev_${i}:String}`).join(", ")})`;
    }
    if (source) {
      const srcs = source.split(",").filter(Boolean);
      srcs.forEach((s, i) => { params[`src_${i}`] = s; });
      filterClauses += ` AND scope_name IN (${srcs.map((_, i) => `{src_${i}:String}`).join(", ")})`;
    }

    try {
      const client = this.clickhouseService.getClient();
      const logsTable = this.clickhouseService.qualifyTable("logs");

      // Total + by severity in one query
      const sql = `
        SELECT
          count() as total,
          countIf(severity_text = 'error' OR severity_text = 'fatal') as error_count,
          countIf(severity_text = 'warn') as warn_count,
          uniqExact(service_name) as service_count
        FROM ${logsTable}
        WHERE organization_id = {organizationId:String}
          AND timestamp >= fromUnixTimestamp64Milli({startMs:UInt64})
          AND timestamp <= fromUnixTimestamp64Milli({endMs:UInt64})
          ${filterClauses}
      `;
      const result = await client.query({
        query: sql,
        query_params: params,
        format: "JSONEachRow",
      });
      const rows = (await result.json()) as any[];
      const row = rows[0] || {};

      // By service breakdown
      const serviceSql = `
        SELECT service_name, count() as count
        FROM ${logsTable}
        WHERE organization_id = {organizationId:String}
          AND timestamp >= fromUnixTimestamp64Milli({startMs:UInt64})
          AND timestamp <= fromUnixTimestamp64Milli({endMs:UInt64})
          ${filterClauses}
        GROUP BY service_name
        ORDER BY count DESC
        LIMIT 50
      `;
      const serviceResult = await client.query({
        query: serviceSql,
        query_params: params,
        format: "JSONEachRow",
      });
      const serviceRows = (await serviceResult.json()) as any[];
      const byService: Record<string, number> = {};
      for (const sr of serviceRows) {
        byService[sr.service_name] = Number(sr.count);
      }

      // By severity breakdown
      const severitySql = `
        SELECT severity_text, count() as count
        FROM ${logsTable}
        WHERE organization_id = {organizationId:String}
          AND timestamp >= fromUnixTimestamp64Milli({startMs:UInt64})
          AND timestamp <= fromUnixTimestamp64Milli({endMs:UInt64})
          ${filterClauses}
        GROUP BY severity_text
        ORDER BY count DESC
      `;
      const severityResult = await client.query({
        query: severitySql,
        query_params: params,
        format: "JSONEachRow",
      });
      const severityRows = (await severityResult.json()) as any[];
      const bySeverity: Record<string, number> = {};
      for (const sr of severityRows) {
        bySeverity[sr.severity_text] = Number(sr.count);
      }

      const durationMinutes = Math.max((endMs - startMs) / 60000, 1);

      return {
        status: "success",
        data: {
          totalLogs: Number(row.total) || 0,
          errorCount: Number(row.error_count) || 0,
          warnCount: Number(row.warn_count) || 0,
          serviceCount: Number(row.service_count) || 0,
          avgRatePerMin: Math.round((Number(row.total) || 0) / durationMinutes),
          byService,
          bySeverity,
        },
      };
    } catch (err) {
      this.logger.error(`Stats query failed: ${err}`);
      return {
        status: "error",
        message: `Stats query failed: ${err instanceof Error ? err.message : String(err)}`,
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

  /**
   * POST /query — query log records
   * Frontend: logsApi.query() → collectorClient.post(LOGS_QUERY, params)
   * Body: { query?, start, end, limit?, offset?, severityLevels?, services?, traceId? }
   */
  @Post("query")
  @RequirePermissions("telemetry:logs:read")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Query log records" })
  @ApiResponse({ status: 200, description: 'Log records' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async queryLogs(
    @CurrentUser() user: AuthenticatedUser,
    @Body()
    body: {
      query?: string;
      rawQuery?: string;
      dialect?: string;
      start: number;
      end: number;
      limit?: number;
      offset?: number;
      severityLevels?: string[];
      services?: string[];
      sources?: string[];
      traceId?: string;
      // TFQL resource attribute filters (extracted by frontend parseTfqlResourceFilters)
      k8sNamespace?: string;
      k8sPodName?: string;
      k8sContainerName?: string;
      k8sClusterId?: string;
      k8sNodeName?: string;
      k8sDeploymentName?: string;
      hostName?: string;
      uptimeMonitorId?: string;
      uptimeMonitorName?: string;
    },
  ) {
    // Multi-dialect raw query: parse any supported dialect (TFQL, PromQL,
    // Elasticsearch, Kafka QL, NRQL, Datadog, Splunk) into structured filters
    // and merge into the body. Explicit body fields always WIN.
    if (body.rawQuery) {
      this.mergeRawQueryIntoBody(body);
    }

    const orgId = this.getOrgId(user);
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

    // Text search on body
    if (body.query) {
      conditions.push("positionCaseInsensitive(body, {searchQuery:String}) > 0");
      params["searchQuery"] = body.query;
    }

    // Severity filter
    if (body.severityLevels && body.severityLevels.length > 0) {
      const severityPlaceholders = body.severityLevels
        .map((_, i) => `{sev_${i}:String}`)
        .join(", ");
      conditions.push(`severity_text IN (${severityPlaceholders})`);
      body.severityLevels.forEach((level, i) => {
        params[`sev_${i}`] = level;
      });
    }

    // Service filter
    if (body.services && body.services.length > 0) {
      const servicePlaceholders = body.services
        .map((_, i) => `{svc_${i}:String}`)
        .join(", ");
      conditions.push(`service_name IN (${servicePlaceholders})`);
      body.services.forEach((svc, i) => {
        params[`svc_${i}`] = svc;
      });
    }

    // Source filter (scope_name)
    if (body.sources && body.sources.length > 0) {
      const sourcePlaceholders = body.sources
        .map((_, i) => `{src_${i}:String}`)
        .join(", ");
      conditions.push(`scope_name IN (${sourcePlaceholders})`);
      body.sources.forEach((src, i) => {
        params[`src_${i}`] = src;
      });
    }

    // Trace ID filter
    if (body.traceId) {
      conditions.push("trace_id = {traceId:String}");
      params["traceId"] = body.traceId;
    }

    // Resource attribute filters (from TFQL resource.* terms)
    const resourceFilterMap: Record<string, string> = {
      k8sNamespace: "k8s.namespace.name",
      k8sPodName: "k8s.pod.name",
      k8sContainerName: "k8s.container.name",
      k8sClusterId: "k8s.cluster.id",
      k8sNodeName: "k8s.node.name",
      k8sDeploymentName: "k8s.deployment.name",
      hostName: "host.name",
      uptimeMonitorId: "uptime.monitor_id",
      uptimeMonitorName: "uptime.monitor_name",
    };
    for (const [bodyKey, attrKey] of Object.entries(resourceFilterMap)) {
      const val = (body as any)[bodyKey];
      if (val) {
        const paramName = `rf_${bodyKey}`;
        conditions.push(
          `resource_attributes['${attrKey}'] = {${paramName}:String}`,
        );
        params[paramName] = val;
      }
    }

    const whereClause = conditions.join(" AND ");

    try {
      const client = this.clickhouseService.getClient();
      const logsTable = this.clickhouseService.qualifyTable("logs");

      // Get total count
      const countSql = `SELECT count() as total FROM ${logsTable} WHERE ${whereClause}`;
      const countResult = await client.query({
        query: countSql,
        query_params: params,
        format: "JSONEachRow",
      });
      const countRows = (await countResult.json()) as any[];
      const total = Number(countRows[0]?.total) || 0;

      // Get log records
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

  /**
   * GET / — shorthand query using query params
   * Aliases POST /query for backward compatibility
   */
  @Get()
  @RequirePermissions("telemetry:logs:read")
  @ApiOperation({ summary: "Query logs via query params" })
  @ApiResponse({ status: 200, description: 'Log records' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiQuery({ name: "from", required: true, type: String })
  @ApiQuery({ name: "to", required: true, type: String })
  @ApiQuery({ name: "serviceName", required: false, type: String })
  @ApiQuery({ name: "severity", required: false, type: String })
  @ApiQuery({ name: "traceId", required: false, type: String })
  @ApiQuery({ name: "query", required: false, type: String })
  @ApiQuery({ name: "limit", required: false, type: Number })
  @ApiQuery({ name: "offset", required: false, type: Number })
  async queryLogsGet(
    @CurrentUser() user: AuthenticatedUser,
    @Query("from") from: string,
    @Query("to") to: string,
    @Query("serviceName") serviceName?: string,
    @Query("severity") severity?: string,
    @Query("traceId") traceId?: string,
    @Query("query") query?: string,
    @Query("limit") limit?: number,
    @Query("offset") offset?: number,
  ) {
    return this.queryLogs(user, {
      start: Number(from),
      end: Number(to),
      query: query || undefined,
      services: serviceName ? [serviceName] : undefined,
      severityLevels: severity ? [severity] : undefined,
      traceId: traceId || undefined,
      limit: limit ? Number(limit) : undefined,
      offset: offset ? Number(offset) : undefined,
    });
  }

  /**
   * POST /volume — log volume aggregation by time bucket
   * Frontend: logsApi.getVolume() → collectorClient.post(LOGS + '/volume', ...)
   * Returns: LogAggregation[] = [{ timestamp, count, byLevel: { info, error, ... } }]
   */
  @Post("volume")
  @RequirePermissions("telemetry:logs:read")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Get log volume aggregation" })
  @ApiResponse({ status: 200, description: 'Log volume data' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async getVolume(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: {
      start: number;
      end: number;
      interval?: number;
      query?: string;
      serviceName?: string[];
      severity?: string[];
      source?: string[];
      rawQuery?: string;
      dialect?: string;
    },
  ) {
    const orgId = this.getOrgId(user);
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

    // Decompose a raw dialect query (TFQL/PromQL/…) into structured filters so
    // ANY resource field (service, severity, k8s.*, host.name) filters the
    // volume the same way it filters the logs table. Explicit body fields win.
    let resourceAttrs: Record<string, string> = {};
    if (body.rawQuery && body.rawQuery.trim()) {
      const parsed = this.parseRawQueryForAggregation(
        body.rawQuery,
        body.dialect,
      );
      if (!body.query && parsed.bodyQuery) body.query = parsed.bodyQuery;
      if (!body.serviceName?.length && parsed.serviceNames?.length)
        body.serviceName = parsed.serviceNames;
      if (!body.severity?.length && parsed.severities?.length)
        body.severity = parsed.severities;
      resourceAttrs = parsed.resourceAttrs;
    }

    // Build optional filter clauses from TFQL-decomposed filters
    let filterClauses = "";
    if (body.query) {
      params[`body_q`] = body.query;
      filterClauses += ` AND positionCaseInsensitive(body, {body_q:String}) > 0`;
    }
    filterClauses += this.appendResourceAttrClauses(resourceAttrs, params);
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

      // Group by timestamp bucket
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
      return { status: "error", message: `Volume query failed: ${err instanceof Error ? err.message : String(err)}`, data: [] };
    }
  }

  /**
   * GET /services — distinct service names
   * Frontend: logsApi.getServices() → collectorClient.get(LOGS + '/services')
   */
  @Get("services")
  @RequirePermissions("telemetry:logs:read")
  @ApiOperation({ summary: "Get service names that emit logs" })
  @ApiResponse({ status: 200, description: 'Service names' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async getServices(@CurrentUser() user: AuthenticatedUser) {
    const orgId = this.getOrgId(user);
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
      return { status: "error", message: `Services query failed: ${err instanceof Error ? err.message : String(err)}`, data: [] };
    }
  }

  /**
   * GET /sources — distinct log source types (scope_name)
   * Frontend: logsApi.getSources() → collectorClient.get(LOGS_SOURCES)
   */
  @Get("sources")
  @RequirePermissions("telemetry:logs:read")
  @ApiOperation({ summary: "Get distinct log source types" })
  @ApiResponse({ status: 200, description: 'Log source types' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async getSources(@CurrentUser() user: AuthenticatedUser) {
    const orgId = this.getOrgId(user);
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
      return { status: "error", message: `Sources query failed: ${err instanceof Error ? err.message : String(err)}`, data: [] };
    }
  }

  /**
   * GET /patterns — auto-detected log patterns grouped by normalized body
   * Frontend: logsApi.getPatterns() → collectorClient.get(LOGS_PATTERNS, { params })
   */
  @Get("patterns")
  @RequirePermissions("telemetry:logs:read")
  @ApiOperation({ summary: "Get auto-detected log patterns" })
  @ApiResponse({ status: 200, description: 'Log patterns' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiQuery({ name: "from", required: false, type: String })
  @ApiQuery({ name: "to", required: false, type: String })
  @ApiQuery({ name: "limit", required: false, type: Number })
  @ApiQuery({ name: "sources", required: false, type: String })
  @ApiQuery({ name: "services", required: false, type: String })
  async getPatterns(
    @CurrentUser() user: AuthenticatedUser,
    @Query("from") from?: string,
    @Query("to") to?: string,
    @Query("limit") limit?: number,
    @Query("sources") sources?: string,
    @Query("services") qServices?: string,
  ) {
    const orgId = this.getOrgId(user);
    const now = Date.now();
    const startMs = from ? Number(from) : now - 3600000;
    const endMs = to ? Number(to) : now;
    const maxPatterns = Math.min(Number(limit) || 1000, TELEMETRY_HARD_LIMIT);

    // Cache key: quantize time to 60s buckets so nearby requests share cache
    const startBucket = Math.floor(startMs / 60000);
    const endBucket = Math.floor(endMs / 60000);
    const cacheKey = `logs:patterns:${orgId}:${startBucket}:${endBucket}:${maxPatterns}:${sources || ""}:${qServices || ""}`;

    try {
      return await this.cacheService.getOrSet(
        cacheKey,
        () => this.executePatternQuery(orgId, startMs, endMs, maxPatterns, sources, qServices),
        { ttl: 60 }, // L1 60s, L2 (Redis) 60s — patterns are near-realtime
      );
    } catch (err) {
      this.logger.error(`Patterns query failed: ${err}`);
      return { status: "error", message: `Patterns query failed: ${err instanceof Error ? err.message : String(err)}`, data: [], total: 0 };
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
    qServices?: string,
  ) {
    const params: Record<string, string> = {
      organizationId: orgId,
      startMs: String(startMs),
      endMs: String(endMs),
    };
    const ssFilter = this.buildSourceServiceFilter(sources, qServices, params);

    const client = this.clickhouseService.getClient();
    const logsTable = this.clickhouseService.qualifyTable("logs");

    // ClickHouse query settings — guard against runaway queries on large datasets
    const clickhouse_settings = {
      max_execution_time: 90,        // hard kill after 90s (frontend timeout is 120s)
      timeout_overflow_mode: "throw" as const,
    };

    // Two parallel queries: total log count + pattern grouping (capped at 500K)
    const totalSql = `
      SELECT count() AS total
      FROM ${logsTable}
      WHERE organization_id = {organizationId:String}
        AND timestamp >= fromUnixTimestamp64Milli({startMs:UInt64})
        AND timestamp <= fromUnixTimestamp64Milli({endMs:UInt64})
        ${ssFilter.clauses}
    `;

    // 20-bucket histogram per pattern via sumMap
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
      // Convert sparse sumMap result → dense 20-element histogram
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

  /**
   * GET /top-errors — top error messages ranked by occurrence count
   * Frontend: logsApi.getTopErrors() → collectorClient.get(LOGS_TOP_ERRORS, { params })
   */
  @Get("top-errors")
  @RequirePermissions("telemetry:logs:read")
  @ApiOperation({ summary: "Get top error messages" })
  @ApiResponse({ status: 200, description: 'Top error messages' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiQuery({ name: "from", required: false, type: String })
  @ApiQuery({ name: "to", required: false, type: String })
  @ApiQuery({ name: "limit", required: false, type: Number })
  @ApiQuery({ name: "sources", required: false, type: String })
  @ApiQuery({ name: "services", required: false, type: String })
  async getTopErrors(
    @CurrentUser() user: AuthenticatedUser,
    @Query("from") from?: string,
    @Query("to") to?: string,
    @Query("limit") limit?: number,
    @Query("sources") sources?: string,
    @Query("services") qServices?: string,
  ) {
    const orgId = this.getOrgId(user);
    const now = Date.now();
    const startMs = from ? Number(from) : now - 3600000;
    const endMs = to ? Number(to) : now;
    const maxLimit = Math.min(Number(limit) || 10, 50);

    const params: Record<string, string> = {
      organizationId: orgId,
      startMs: String(startMs),
      endMs: String(endMs),
    };
    const ssFilter = this.buildSourceServiceFilter(sources, qServices, params);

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

      const cacheKey = `logs:topErrors:${orgId}:${Math.floor(startMs / 60000)}:${Math.floor(endMs / 60000)}:${maxLimit}:${sources || ""}:${qServices || ""}`;
      return await this.cacheService.getOrSet(cacheKey, async () => {
        const result = await client.query({
          query: sql,
          query_params: params,
          format: "JSONEachRow",
          clickhouse_settings: { max_execution_time: 60, timeout_overflow_mode: "throw" as const },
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
      }, { ttl: 60 });
    } catch (err) {
      this.logger.error(`Top errors query failed: ${err}`);
      return { status: "error", message: `Top errors query failed: ${err instanceof Error ? err.message : String(err)}`, data: [] };
    }
  }

  /**
   * GET /service-breakdown — per-service log statistics
   * Frontend: logsApi.getServiceBreakdown() → collectorClient.get(LOGS_SERVICE_BREAKDOWN, { params })
   */
  @Get("service-breakdown")
  @RequirePermissions("telemetry:logs:read")
  @ApiOperation({ summary: "Get per-service log breakdown" })
  @ApiResponse({ status: 200, description: 'Per-service log breakdown' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiQuery({ name: "from", required: false, type: String })
  @ApiQuery({ name: "to", required: false, type: String })
  @ApiQuery({ name: "limit", required: false, type: Number })
  @ApiQuery({ name: "sources", required: false, type: String })
  @ApiQuery({ name: "services", required: false, type: String })
  async getServiceBreakdown(
    @CurrentUser() user: AuthenticatedUser,
    @Query("from") from?: string,
    @Query("to") to?: string,
    @Query("limit") limit?: number,
    @Query("sources") sources?: string,
    @Query("services") qServices?: string,
  ) {
    const orgId = this.getOrgId(user);
    const now = Date.now();
    const startMs = from ? Number(from) : now - 3600000;
    const endMs = to ? Number(to) : now;
    const maxLimit = Math.min(Number(limit) || 20, 100);

    const params: Record<string, string> = {
      organizationId: orgId,
      startMs: String(startMs),
      endMs: String(endMs),
    };
    const ssFilter = this.buildSourceServiceFilter(sources, qServices, params);

    try {
      const client = this.clickhouseService.getClient();
      const logsTable = this.clickhouseService.qualifyTable("logs");

      // Main breakdown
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

      const chSettings = { max_execution_time: 60, timeout_overflow_mode: "throw" as const };

      const breakdownResult = await client.query({
        query: breakdownSql,
        query_params: params,
        format: "JSONEachRow",
        clickhouse_settings: chSettings,
      });
      const breakdownRows = (await breakdownResult.json()) as any[];

      if (breakdownRows.length === 0) {
        return { status: "success", data: [] };
      }

      // Get top error per service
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
          GROUP BY service_name, body
          ORDER BY service_name, cnt DESC
          LIMIT 1 BY service_name
        `;

        const topErrorResult = await client.query({
          query: topErrorSql,
          query_params: { ...params, serviceNames },
          format: "JSONEachRow",
          clickhouse_settings: chSettings,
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
      return { status: "error", message: `Service breakdown query failed: ${err instanceof Error ? err.message : String(err)}`, data: [] };
    }
  }

  /**
   * GET /tail — poll for new logs since a timestamp (used by stream tab)
   * Frontend: logsStore.startStreaming() polls this endpoint
   */
  @Get("tail")
  @RequirePermissions("telemetry:logs:read")
  @ApiOperation({ summary: "Tail recent logs for streaming" })
  @ApiResponse({ status: 200, description: 'Recent logs' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiQuery({
    name: "since",
    required: false,
    type: String,
    description: "Unix ms timestamp to fetch logs after",
  })
  @ApiQuery({ name: "limit", required: false, type: Number })
  @ApiQuery({
    name: "services",
    required: false,
    type: String,
    description: "Comma-separated service filter",
  })
  @ApiQuery({
    name: "levels",
    required: false,
    type: String,
    description: "Comma-separated severity levels",
  })
  async tailLogs(
    @CurrentUser() user: AuthenticatedUser,
    @Query("since") since?: string,
    @Query("limit") limit?: number,
    @Query("services") services?: string,
    @Query("levels") levels?: string,
  ) {
    const orgId = this.getOrgId(user);
    const maxLimit = Math.min(Number(limit) || 50, 200);
    const sinceMs = since ? Number(since) : Date.now() - 10000; // Default: last 10s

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
        log_attributes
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

      // Reverse to chronological order (oldest first)
      const data = rows
        .map((row: any, idx: number) => this.mapLogRow(row, idx))
        .reverse();

      return { status: "success", data };
    } catch (err) {
      this.logger.error(`Tail query failed: ${err}`);
      return { status: "error", message: `Tail query failed: ${err instanceof Error ? err.message : String(err)}`, data: [] };
    }
  }

  @Post("otlp")
  @RequirePermissions("telemetry:logs:write")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Ingest logs via OTLP" })
  @ApiResponse({ status: 200, description: 'Logs ingested' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async ingestOTLP(@Body() dto: any) {
    // OTLP ingestion handled by dedicated ingestion pipeline
    return { status: "success", data: { success: true, received: 0 } };
  }

  /**
   * Map a ClickHouse row to the frontend LogRecord format
   */
  private mapLogRow(
    row: any,
    idx: number,
  ): {
    id: string;
    timestamp: number;
    observedTimestamp: number;
    severityNumber: number;
    severityText: string;
    body: string;
    attributes: Record<string, string>;
    resource: Record<string, string>;
    traceId?: string;
    spanId?: string;
    traceFlags?: number;
    scopeName: string;
  } {
    const ts = this.toUnixMs(row.timestamp);
    const obsTs = this.toUnixMs(row.observed_timestamp || row.timestamp);

    // Build resource map; ensure "service.name" is present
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
   */
  private parseTfqlResourceFilters(
    tfql: string,
  ): Record<string, string> | undefined {
    const filters: Record<string, string> = {};
    const terms = tfql.split(/\s+AND\s+/i);
    for (const term of terms) {
      const colonIdx = term.indexOf(":");
      if (colonIdx < 0) continue;
      const key = term.substring(0, colonIdx).trim();
      const value = term.substring(colonIdx + 1).trim();
      if (!key || !value) continue;
      if (key.startsWith("resource.")) {
        filters[key.substring("resource.".length)] = value;
      }
    }
    return Object.keys(filters).length > 0 ? filters : undefined;
  }

  private parseTfqlBodyQuery(tfql: string): string | undefined {
    const terms = tfql.split(/\s+AND\s+/i);
    const bodyTerms: string[] = [];
    for (const term of terms) {
      const trimmed = term.trim();
      if (!trimmed || trimmed.startsWith("resource.") || /^[\w.]+:/.test(trimmed)) continue;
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
