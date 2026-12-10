import { Controller, Get, Logger, Req, UseGuards } from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from "@nestjs/swagger";
import { readFileSync } from "fs";
import { join } from "path";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import { resolveRollupTable, buildTimeConditions } from "@/shared/clickhouse/resolve-rollup-table";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import { requireOrgId } from "@/shared/utils/org-resolver";

let platformVersion = "1.0.0";
try {
  const pkg = JSON.parse(readFileSync(join(process.cwd(), "package.json"), "utf8"));
  platformVersion = pkg.version || platformVersion;
} catch { /* fallback */ }

// SECURITY: this endpoint aggregates ClickHouse rollups (metrics/logs/traces
// counts) and was previously anonymous AND org-less — on a multi-tenant
// (whitelabel) deployment that leaked cross-org volumes to any caller. It is
// consumed by the authenticated web UI (collectorClient attaches the JWT), so
// it is now JWT-guarded and every rollup query is scoped to the caller's org.
@ApiTags('telemetry/status')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller("telemetry")
export class TelemetryStatusController {
  private readonly logger = new Logger(TelemetryStatusController.name);

  constructor(private readonly clickhouseService: ClickHouseService) {}

  /**
   * Ping the OTEL Collector health endpoint to verify it is reachable.
   * Supports both tfo-collector (custom) and community OTEL collector.
   * Health check port: 13133 (standard OTEL health_check extension).
   */
  private async pingCollector(): Promise<{
    reachable: boolean;
    version?: string;
    uptime?: string | number;
    status?: string;
  }> {
    // Derive collector health URL from OTEL exporter endpoint
    // OTEL_EXPORTER_OTLP_ENDPOINT = http://localhost:4318  → health at http://localhost:13133
    // OTEL_COLLECTOR_ENDPOINT     = http://tfo-collector:4318 → health at http://tfo-collector:13133
    // Prefer OTEL_EXPORTER_OTLP_ENDPOINT (localhost-reachable) over OTEL_COLLECTOR_ENDPOINT
    // (Docker-internal) so the health check works in both local dev and Docker environments.
    const exporterEndpoint =
      process.env.OTEL_EXPORTER_OTLP_ENDPOINT ||
      process.env.OTEL_COLLECTOR_ENDPOINT ||
      "http://localhost:4318";

    const collectorHealthUrl =
      process.env.OTEL_COLLECTOR_HEALTH_URL ||
      exporterEndpoint.replace(/:\d+$/, ":13133");

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3000);

      const response = await fetch(collectorHealthUrl, {
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (response.ok) {
        // Try to parse response body for version/uptime info
        try {
          const body = await response.json();
          return {
            reachable: true,
            version: body?.version || undefined,
            uptime: body?.uptime || body?.start_time_unix_nano || undefined,
            status: body?.status || undefined,
          };
        } catch {
          // Health endpoint returned 200 but no JSON — still reachable
          return { reachable: true };
        }
      }

      // Non-200 but responded — collector is alive but health check returned error
      this.logger.warn(
        `Collector health check returned ${response.status} at ${collectorHealthUrl}`,
      );
      return { reachable: true };
    } catch (err) {
      this.logger.debug(
        `Collector not reachable at ${collectorHealthUrl}: ${err}`,
      );
      return { reachable: false };
    }
  }

  @Get("status")
  @RequirePermissions("telemetry:read")
  @ApiOperation({ summary: "Get telemetry collector connection status" })
  @ApiResponse({ status: 200, description: "Collector status" })
  async getStatus(@Req() req: any) {
    // SECURITY: scope every rollup query to the caller's JWT org (IDOR guard).
    const organizationId = requireOrgId(req.user);
    // Run collector health check and ClickHouse ping in parallel
    const [collectorHealth, clickhouseAlive] = await Promise.all([
      this.pingCollector(),
      this.clickhouseService.ping(),
    ]);

    if (!clickhouseAlive) {
      return {
        status: "success",
        data: {
          connected: collectorHealth.reachable,
          collectorReachable: collectorHealth.reachable,
          clickhouseAlive: false,
          dataFlowing: false,
          collectorVersion: collectorHealth.version || platformVersion,
          uptime: collectorHealth.uptime,
          metrics: { received: 0, processed: 0, errors: 0 },
          logs: { received: 0, processed: 0, errors: 0 },
          traces: { received: 0, processed: 0, errors: 0 },
        },
      };
    }

    const client = this.clickhouseService.getClient();

    try {
      // Use 5m MVs (300s step) for recent data counts — minimal row scan
      const metricsRollup = resolveRollupTable("metrics", 300);
      const logsRollup = resolveRollupTable("logs", 300);
      const tracesRollup = resolveRollupTable("traces", 300);

      const now = Date.now();
      const fiveMinAgo = now - 5 * 60 * 1000;
      const params: Record<string, string> = {
        startMs: String(fiveMinAgo),
        endMs: String(now),
        organizationId,
      };

      const [mFrom, mTo] = buildTimeConditions(metricsRollup);
      const [lFrom, lTo] = buildTimeConditions(logsRollup);
      const [tFrom, tTo] = buildTimeConditions(tracesRollup);

      // AggregatingMergeTree: use countMerge/countMergeIf (no nesting)
      // SummingMergeTree: use sum/sumIf on plain integer count column
      const metricsCountExpr = !metricsRollup.isMaterializedView ? "count()"
        : metricsRollup.engineType === "summing" ? "sum(count)"
        : "countMerge(count)";
      const logsCountExpr = logsRollup.isMaterializedView ? "sum(count)" : "count()";
      const logsErrorExpr = logsRollup.isMaterializedView
        ? "sumIf(count, severity_text = 'ERROR')"
        : "countIf(severity_text = 'ERROR')";
      const tracesCountExpr = !tracesRollup.isMaterializedView ? "count()"
        : tracesRollup.engineType === "summing" ? "sum(count)"
        : "countMerge(count)";
      const tracesErrorExpr = !tracesRollup.isMaterializedView ? "countIf(status_code = 'ERROR')"
        : tracesRollup.engineType === "summing" ? "sumIf(count, status_code = 'ERROR')"
        : "countMergeIf(count, status_code = 'ERROR')";

      // Use 6h MVs for earliest-data snapshot
      const m6h = resolveRollupTable("metrics", 21600);
      const l6h = resolveRollupTable("logs", 21600);
      const t6h = resolveRollupTable("traces", 21600);

      const [metricsResult, logsResult, tracesResult, snapshotResult] =
        await Promise.all([
          client
            .query({
              query: `SELECT ${metricsCountExpr} as received FROM ${metricsRollup.table} WHERE ${mFrom} AND ${mTo} AND organization_id = {organizationId:String}`,
              query_params: params,
              format: "JSONEachRow",
            })
            .then((r) => r.json() as Promise<{ received: string }[]>),

          client
            .query({
              query: `SELECT ${logsCountExpr} as received, ${logsErrorExpr} as errors FROM ${logsRollup.table} WHERE ${lFrom} AND ${lTo} AND organization_id = {organizationId:String}`,
              query_params: params,
              format: "JSONEachRow",
            })
            .then(
              (r) =>
                r.json() as Promise<{ received: string; errors: string }[]>,
            ),

          client
            .query({
              query: `SELECT ${tracesCountExpr} as received, ${tracesErrorExpr} as errors FROM ${tracesRollup.table} WHERE ${tFrom} AND ${tTo} AND organization_id = {organizationId:String}`,
              query_params: params,
              format: "JSONEachRow",
            })
            .then(
              (r) =>
                r.json() as Promise<{ received: string; errors: string }[]>,
            ),

          client
            .query({
              query: `SELECT min(ts) as earliest FROM (
                SELECT min(${m6h.timestampCol}) as ts FROM ${m6h.table} WHERE ${m6h.timestampCol} > '1970-01-02' AND organization_id = {organizationId:String}
                UNION ALL SELECT min(${l6h.timestampCol}) FROM ${l6h.table} WHERE ${l6h.timestampCol} > '1970-01-02' AND organization_id = {organizationId:String}
                UNION ALL SELECT min(${t6h.timestampCol}) FROM ${t6h.table} WHERE ${t6h.timestampCol} > '1970-01-02' AND organization_id = {organizationId:String}
              ) WHERE ts > '1970-01-02'`,
              query_params: { organizationId },
              format: "JSONEachRow",
            })
            .then((r) => r.json() as Promise<{ earliest: string }[]>),
        ]);

      const metrics = metricsResult[0] || { received: "0" };
      const logs = logsResult[0] || { received: "0", errors: "0" };
      const traces = tracesResult[0] || { received: "0", errors: "0" };
      const snapshot = snapshotResult[0]?.earliest || null;

      const metricsReceived = Number(metrics.received);
      const logsReceived = Number(logs.received);
      const tracesReceived = Number(traces.received);

      const dataFlowing =
        metricsReceived > 0 || logsReceived > 0 || tracesReceived > 0;

      return {
        status: "success",
        data: {
          // connected = true if collector is reachable OR data is flowing
          // (data flowing implies collector was working recently even if health check fails)
          connected: collectorHealth.reachable || dataFlowing,
          collectorReachable: collectorHealth.reachable,
          clickhouseAlive: true,
          dataFlowing,
          collectorVersion: collectorHealth.version || platformVersion,
          uptime: collectorHealth.uptime,
          snapshot: snapshot || undefined,
          metrics: {
            received: metricsReceived,
            processed: metricsReceived,
            errors: 0,
          },
          logs: {
            received: logsReceived,
            processed: logsReceived,
            errors: Number(logs.errors),
          },
          traces: {
            received: tracesReceived,
            processed: tracesReceived,
            errors: Number(traces.errors),
          },
        },
      };
    } catch (err) {
      this.logger.error(`Telemetry status query failed: ${err}`);
      return {
        status: "success",
        data: {
          connected: collectorHealth.reachable,
          collectorReachable: collectorHealth.reachable,
          clickhouseAlive: true,
          dataFlowing: false,
          collectorVersion: collectorHealth.version || platformVersion,
          uptime: collectorHealth.uptime,
          metrics: { received: 0, processed: 0, errors: 0 },
          logs: { received: 0, processed: 0, errors: 0 },
          traces: { received: 0, processed: 0, errors: 0 },
        },
      };
    }
  }
}
