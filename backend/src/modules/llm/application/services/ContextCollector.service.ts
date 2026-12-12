/**
 * Context Collector Service
 * Collects real context for the AI Assistant / AI Agents (BYOLLM) from the
 * Uptime & Status Page data model. All queries are scoped to the requesting
 * organization (knowledge-base isolation).
 *
 * ClickHouse:
 *   uptime       → uptime_checks raw (aggregated with standard functions)
 *   status-page  → uptime_checks raw (latest per monitor)
 *   audit        → audit_logs raw + audit_logs_1h aggregated stats
 *
 * PostgreSQL only:
 *   alerts / alert-rules / alert-rule-templates → alert_rules + alert_instances
 *   iam + sub    → users + roles + role_permissions
 *   tenancy + sub→ organizations + workspaces
 *   notifications→ notification_channels
 *   ai-assistant → llm_providers
 *   system-setup → notification_channels + llm_providers
 *   account-*    → users + user_sessions (user-scoped via userId)
 */

import { Injectable, Logger, Optional } from "@nestjs/common";
import { InjectDataSource } from "@nestjs/typeorm";
import { DataSource } from "typeorm";
import { ClickHouseService } from "../../../../shared/clickhouse/clickhouse.service";
import {
  getTotalRuleCount,
  getRuleCountByCategory,
  getAllCategories,
} from "../../../alerting/domain/rules-library/registry";
import type { ContextType } from "../../domain/aggregates/Conversation";
import type { TelemetryContext } from "./PromptBuilder.service";

// ── Option types ──────────────────────────────────────────────────────────────

export interface CollectContextOptions {
  organizationId: string;
  userId?: string;
  contextType: ContextType;
  contextId?: string;
  timeRange?: { from: Date; to: Date };
  maxItems?: number;
}

// ── Collector registry types ────────────────────────────────────────────────
// A CollectorFn receives the resolved dispatch arguments and returns a context.
// The dispatch switch was replaced by a Map<ContextType, CollectorFn> so
// contexts can be registered/gated in one place without a growing switch.
interface CollectorArgs {
  organizationId: string;
  contextType: ContextType;
  contextId?: string;
  timeRange: { from: Date; to: Date };
  userId?: string;
}
type CollectorFn = (a: CollectorArgs) => Promise<TelemetryContext>;

// ── ClickHouse row types ──────────────────────────────────────────────────────

interface UptimeMonitorRow {
  monitor_id: string;
  monitor_name: string;
  region: string;
  total_checks: number;
  success_count: number;
  failure_count: number;
  availability_pct: number;
  avg_response_ms: number;
  p95_response_ms: number;
  max_response_ms: number;
}

interface UptimeFailureRow {
  monitor_name: string;
  status: string;
  status_code: number;
  error_code: string;
  error_message: string;
  region: string;
  checked_at: string;
}

interface AuditLogRow {
  timestamp: string;
  user_id: string;
  user_email: string;
  event_type: string;
  action: string;
  resource: string;
  resource_id: string;
  result: string;
  ip_address: string;
}

interface AuditStatsRow {
  hour: string;
  event_type: string;
  result: string;
  count: number;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Format a Date as "YYYY-MM-DD HH:MM:SS" for ClickHouse DateTime params */
function fmtCH(d: Date): string {
  return d.toISOString().replace("T", " ").split(".")[0];
}

@Injectable()
export class ContextCollectorService {
  private readonly logger = new Logger(ContextCollectorService.name);

  /**
   * Context → collector registry (replaces the old dispatch switch).
   * Built once; every entry binds to a collector method with identical args to
   * the former switch. Unregistered contexts fall through to `empty()`.
   */
  private readonly collectors: Map<ContextType, CollectorFn> =
    this.buildCollectors();

  constructor(
    @Optional()
    private readonly clickhouse?: ClickHouseService,
    @Optional()
    @InjectDataSource()
    private readonly dataSource?: DataSource,
  ) {}

  // ── Public API ──────────────────────────────────────────────────────────────

  async collectContext(
    options: CollectContextOptions,
  ): Promise<TelemetryContext> {
    const { contextType, organizationId, contextId, userId } = options;
    const timeRange = options.timeRange ?? this.defaultRange();

    this.logger.log(
      `[ContextCollector] type="${contextType}" org="${organizationId}" ` +
        `from=${fmtCH(timeRange.from)} to=${fmtCH(timeRange.to)} ` +
        `ch=${this.clickhouse ? "connected" : "MISSING"} pg=${this.dataSource ? "connected" : "MISSING"}`,
    );

    try {
      // 5-second timeout so slow sources never block chat
      const ctx = await Promise.race([
        this.dispatch(contextType, organizationId, contextId, timeRange, userId),
        new Promise<TelemetryContext>((_, reject) =>
          setTimeout(() => reject(new Error("context-timeout")), 5000),
        ),
      ]);
      this.logger.log(
        `[ContextCollector] type="${contextType}" summary="${ctx.summary.substring(0, 120)}"`,
      );
      return ctx;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === "context-timeout") {
        this.logger.warn(
          `[ContextCollector] TIMEOUT for type="${contextType}"`,
        );
        return this.unavailable(
          contextType,
          timeRange,
          "Query timed out after 5 seconds",
        );
      }
      this.logger.error(
        `[ContextCollector] ERROR for type="${contextType}": ${err}`,
      );
      return this.unavailable(contextType, timeRange, String(err));
    }
  }

  // ── Dispatch ────────────────────────────────────────────────────────────────

  private dispatch(
    contextType: ContextType,
    organizationId: string,
    contextId: string | undefined,
    timeRange: { from: Date; to: Date },
    userId?: string,
  ): Promise<TelemetryContext> {
    const fn = this.collectors.get(contextType);
    if (fn) {
      return fn({ organizationId, contextType, contextId, timeRange, userId });
    }
    // Unregistered context (e.g. db-monitoring-clickhouse) → empty, as before.
    return Promise.resolve(this.empty(contextType, timeRange));
  }

  /**
   * Build the context → collector registry. Every entry preserves the exact
   * collector call (and arguments) the former dispatch switch used. Contexts
   * that share a collector are registered together via `add([...], fn)`.
   */
  private buildCollectors(): Map<ContextType, CollectorFn> {
    const m = new Map<ContextType, CollectorFn>();
    const add = (types: ContextType[], fn: CollectorFn): void => {
      for (const t of types) m.set(t, fn);
    };

    // ── Uptime & Status Page (ClickHouse uptime_checks + PostgreSQL) ──
    add(["uptime", "dashboard"], ({ organizationId, timeRange }) =>
      this.uptimeContext(organizationId, timeRange),
    );
    add(["status-page"], ({ organizationId, timeRange }) =>
      this.statusPageContext(organizationId, timeRange),
    );
    add(["audit"], ({ organizationId, timeRange }) =>
      this.auditContext(organizationId, timeRange),
    );

    // ── Alerts, rules & rule templates (PostgreSQL) ──
    add(
      ["alerts", "alert-rules"],
      ({ organizationId, timeRange }) =>
        this.alertsContext(organizationId, timeRange),
    );
    add(["alert-rule-templates"], ({ contextType, timeRange }) =>
      this.alertRuleTemplatesContext(contextType, timeRange),
    );

    // ── Core: IAM + Tenancy ──
    add(
      [
        "iam",
        "iam-users",
        "iam-roles",
        "iam-permissions",
        "iam-matrix",
        "iam-assignments",
      ],
      ({ organizationId }) => this.iamContext(organizationId),
    );
    add(
      [
        "tenancy",
        "tenancy-regions",
        "tenancy-organizations",
        "tenancy-workspaces",
        "tenancy-tenants",
        "account-organization",
      ],
      ({ organizationId }) => this.tenancyContext(organizationId),
    );

    // ── Notifications ──
    add(
      ["notifications", "system-channels", "account-notifications"],
      ({ organizationId }) => this.notificationsContext(organizationId),
    );

    // ── AI assistant / AI agents (BYOLLM) + setup ──
    add(["ai-assistant", "ai-agents"], ({ organizationId }) =>
      this.aiAssistantContext(organizationId),
    );
    add(["system-setup"], ({ organizationId }) =>
      this.systemSetupContext(organizationId),
    );

    // ── Account pages — need userId for user-scoped queries ──
    add(
      [
        "account-profile",
        "account-security",
        "account-sessions",
        "account-preferences",
      ],
      ({ organizationId, contextType, timeRange, userId }) =>
        userId
          ? this.accountContext(userId, organizationId, contextType)
          : Promise.resolve(this.empty(contextType, timeRange)),
    );

    return m;
  }

  // ── Uptime ───────────────────────────────────────────────────────────────────

  private async uptimeContext(
    organizationId: string,
    timeRange: { from: Date; to: Date },
  ): Promise<TelemetryContext> {
    if (!this.clickhouse)
      return this.unavailable("uptime", timeRange, "ClickHouse not connected");
    const client = this.clickhouse.getClient();
    const db = this.clickhouse.getDatabase();

    // Query raw uptime_checks table with standard aggregations
    // (avoids AggregatingMergeTree Merge-function type errors from uptime_checks_1h)
    const result = await client.query({
      query: `
        SELECT
          monitor_id,
          monitor_name,
          region,
          count()                                               AS total_checks,
          countIf(status = 'success')                          AS success_count,
          countIf(status IN ('failure', 'timeout', 'error'))   AS failure_count,
          round(
            if(count() > 0,
               countIf(status = 'success') * 100.0 / count(), 0
            ), 2)                                              AS availability_pct,
          round(avg(response_time), 0)                         AS avg_response_ms,
          round(quantile(0.95)(response_time), 0)              AS p95_response_ms,
          round(max(response_time), 0)                         AS max_response_ms
        FROM ${db}.uptime_checks
        WHERE checked_at >= {fromTime:DateTime64(3)}
          AND checked_at <= {toTime:DateTime64(3)}
          AND organization_id = {orgId:String}
        GROUP BY monitor_id, monitor_name, region
        ORDER BY availability_pct ASC
        LIMIT 50
      `,
      query_params: {
        fromTime: fmtCH(timeRange.from),
        toTime: fmtCH(timeRange.to),
        orgId: organizationId,
      },
      format: "JSONEachRow",
    });
    const monitors = await result.json<UptimeMonitorRow>();

    // Pull the most recent FAILED check records so the assistant can reason about
    // *why* monitors are failing (concrete error_code / HTTP status / message),
    // not just the availability %. Wrapped in try/catch so a ClickHouse instance
    // that has not yet applied the error_code migration still returns the
    // availability context above instead of failing the whole collector.
    let recentFailures: UptimeFailureRow[] = [];
    try {
      const failResult = await client.query({
        query: `
          SELECT
            monitor_name,
            status,
            status_code,
            error_code,
            error_message,
            region,
            checked_at
          FROM ${db}.uptime_checks
          WHERE checked_at >= {fromTime:DateTime64(3)}
            AND checked_at <= {toTime:DateTime64(3)}
            AND organization_id = {orgId:String}
            AND status != 'success'
          ORDER BY checked_at DESC
          LIMIT 50
        `,
        query_params: {
          fromTime: fmtCH(timeRange.from),
          toTime: fmtCH(timeRange.to),
          orgId: organizationId,
        },
        format: "JSONEachRow",
      });
      recentFailures = await failResult.json<UptimeFailureRow>();
    } catch (err) {
      this.logger.debug(
        `[ContextCollector] uptime failure-log query skipped: ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    const highlights: string[] = [];
    if (monitors.length === 0) {
      highlights.push(
        `[SYSTEM] No uptime monitor data found in ClickHouse for the time range ` +
          `${fmtCH(timeRange.from)} to ${fmtCH(timeRange.to)}. ` +
          `This means either no uptime monitors are configured in this organization, ` +
          `or no checks have been recorded in this period. ` +
          `Inform the user of this and suggest they configure monitors in the Uptime Monitoring section.`,
      );
    } else {
      const avgAvail =
        monitors.reduce((s, r) => s + Number(r.availability_pct), 0) /
        monitors.length;
      highlights.push(
        `${monitors.length} monitor(s). Average availability: ${avgAvail.toFixed(2)}%.`,
      );

      const belowSla = monitors.filter(
        (r) => Number(r.availability_pct) < 99.0,
      );
      if (belowSla.length > 0) {
        highlights.push(
          `Below 99% SLA: ${belowSla.map((r) => `${r.monitor_name} (${r.availability_pct}%)`).join(", ")}.`,
        );
      }
      const slow = monitors.filter((r) => Number(r.p95_response_ms) > 2000);
      if (slow.length > 0) {
        highlights.push(
          `Slow monitors (p95>2s): ${slow.map((r) => `${r.monitor_name} ${r.p95_response_ms}ms`).join(", ")}.`,
        );
      }
    }

    // Surface failure causes from the recent check logs so the assistant can
    // explain downtime by concrete error_code, not just availability %.
    if (recentFailures.length > 0) {
      const byCode = new Map<string, number>();
      for (const f of recentFailures) {
        const code = f.error_code || `HTTP_${f.status_code}` || f.status;
        byCode.set(code, (byCode.get(code) ?? 0) + 1);
      }
      const codeBreakdown = [...byCode.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([code, n]) => `${code} (${n})`)
        .join(", ");
      highlights.push(
        `${recentFailures.length} recent failed check(s). Failure causes: ${codeBreakdown}.`,
      );
      const sample = recentFailures
        .slice(0, 5)
        .map(
          (f) =>
            `${f.monitor_name} [${f.error_code || f.status}${f.status_code ? ` ${f.status_code}` : ""}]${f.error_message ? `: ${f.error_message}` : ""}`,
        )
        .join("; ");
      highlights.push(`Latest failures: ${sample}.`);
    }

    return {
      type: "uptime",
      timeRange,
      summary: highlights.join(" "),
      data: { monitors, highlights, recentFailures },
    };
  }

  // ── Status-page ──────────────────────────────────────────────────────────────

  private async statusPageContext(
    organizationId: string,
    timeRange: { from: Date; to: Date },
  ): Promise<TelemetryContext> {
    if (!this.clickhouse)
      return this.unavailable(
        "status-page",
        timeRange,
        "ClickHouse not connected",
      );
    const client = this.clickhouse.getClient();
    const db = this.clickhouse.getDatabase();

    const result = await client.query({
      query: `
        SELECT
          monitor_id, monitor_name, status, response_time,
          checked_at, region
        FROM ${db}.uptime_checks
        WHERE checked_at >= {fromTime:DateTime64(3)}
          AND organization_id = {orgId:String}
        ORDER BY checked_at DESC
        LIMIT 200
      `,
      query_params: { fromTime: fmtCH(timeRange.from), orgId: organizationId },
      format: "JSONEachRow",
    });
    const rawChecks = await result.json<{
      monitor_id: string;
      monitor_name: string;
      status: string;
      response_time: number;
      checked_at: string;
      region: string;
    }>();

    // Latest status per monitor
    const latestByMonitor = new Map<string, (typeof rawChecks)[0]>();
    for (const check of rawChecks) {
      if (!latestByMonitor.has(check.monitor_id))
        latestByMonitor.set(check.monitor_id, check);
    }
    const currentStatus = [...latestByMonitor.values()];

    const highlights: string[] = [];
    if (currentStatus.length === 0) {
      highlights.push("No status data available.");
    } else {
      const operational = currentStatus.filter(
        (c) => c.status === "success",
      ).length;
      const down = currentStatus.filter((c) => c.status !== "success");
      highlights.push(
        `${operational}/${currentStatus.length} monitors operational.`,
      );
      if (down.length > 0) {
        highlights.push(
          `Failing: ${down.map((c) => `${c.monitor_name} [${c.status}]`).join(", ")}.`,
        );
      }
    }
    return {
      type: "status-page",
      timeRange,
      summary: highlights.join(" "),
      data: { currentStatus, totalMonitors: currentStatus.length, highlights },
    };
  }

  private async auditContext(
    organizationId: string,
    timeRange: { from: Date; to: Date },
  ): Promise<TelemetryContext> {
    if (!this.clickhouse)
      return this.unavailable("audit", timeRange, "ClickHouse not connected");
    const client = this.clickhouse.getClient();
    const db = this.clickhouse.getDatabase();

    // Recent raw audit events
    const rawResult = await client.query({
      query: `
        SELECT
          timestamp,
          user_id,
          user_email,
          event_type,
          action,
          resource,
          resource_id,
          result,
          ip_address
        FROM ${db}.audit_logs
        WHERE timestamp >= {fromTime:DateTime64(3)}
          AND timestamp <= {toTime:DateTime64(3)}
          AND organization_id = {orgId:String}
        ORDER BY timestamp DESC
        LIMIT 100
      `,
      query_params: {
        fromTime: fmtCH(timeRange.from),
        toTime: fmtCH(timeRange.to),
        orgId: organizationId,
      },
      format: "JSONEachRow",
    });
    const events = await rawResult.json<AuditLogRow>();

    // Aggregated stats from audit_logs_5m (SummingMergeTree), re-bucketed to the
    // hour on read (audit_logs_1h was consolidated away in migration 1709000000003).
    const statsResult = await client.query({
      query: `
        SELECT
          toStartOfHour(five_minutes) AS hour,
          event_type,
          result,
          sum(count) AS count
        FROM ${db}.audit_logs_5m
        WHERE five_minutes >= {fromTime:DateTime}
          AND five_minutes <= {toTime:DateTime}
          AND organization_id = {orgId:String}
        GROUP BY hour, event_type, result
        ORDER BY hour DESC, count DESC
        LIMIT 50
      `,
      query_params: {
        fromTime: fmtCH(timeRange.from),
        toTime: fmtCH(timeRange.to),
        orgId: organizationId,
      },
      format: "JSONEachRow",
    });
    const stats = await statsResult.json<AuditStatsRow>();

    const highlights: string[] = [];
    if (events.length === 0 && stats.length === 0) {
      highlights.push("No audit events found for the selected time range.");
    } else {
      const failures = events.filter(
        (e) => e.result === "FAILURE" || e.result === "DENIED",
      );
      const actorSet = new Set(events.map((e) => e.user_email));
      highlights.push(
        `${events.length} audit events by ${actorSet.size} actor(s).`,
      );
      if (failures.length > 0) {
        highlights.push(
          `${failures.length} FAILURE/DENIED actions — potential security concern.`,
        );
      }
      const byAction: Record<string, number> = {};
      for (const e of events)
        byAction[e.action] = (byAction[e.action] ?? 0) + 1;
      const topActions = Object.entries(byAction)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([action, count]) => `${action}(${count})`);
      if (topActions.length > 0)
        highlights.push(`Top actions: ${topActions.join(", ")}.`);
    }
    return {
      type: "audit",
      timeRange,
      summary: highlights.join(" "),
      data: { events, stats, highlights },
    };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // PostgreSQL — non-timescale contexts
  // All queries filtered by organization_id for knowledge-base isolation
  // ══════════════════════════════════════════════════════════════════════════

  // ── Alerts ───────────────────────────────────────────────────────────────────

  private async alertsContext(
    organizationId: string,
    timeRange: { from: Date; to: Date },
  ): Promise<TelemetryContext> {
    const [rules, instances] = await Promise.all([
      this.pgQuery<{
        id: string;
        name: string;
        severity: string;
        state: string;
        enabled: boolean;
        last_triggered_at: string | null;
      }>(
        `SELECT id, name, severity, state, enabled, last_triggered_at
         FROM alert_rules
         WHERE organization_id = $1 AND deleted_at IS NULL
         ORDER BY last_triggered_at DESC NULLS LAST
         LIMIT 50`,
        [organizationId],
      ),
      this.pgQuery<{
        title: string;
        severity: string;
        status: string;
        starts_at: string;
        service_name: string | null;
      }>(
        `SELECT title, severity, status, starts_at, labels->>'service' AS service_name
         FROM alert_instances
         WHERE organization_id = $1
           AND starts_at >= $2
           AND starts_at <= $3
         ORDER BY starts_at DESC
         LIMIT 100`,
        [
          organizationId,
          timeRange.from.toISOString(),
          timeRange.to.toISOString(),
        ],
      ),
    ]);

    const firing = instances.filter((i) => i.status === "firing");
    const resolved = instances.filter((i) => i.status === "resolved");
    const criticals = firing.filter((i) => i.severity === "critical");
    const highlights: string[] = [];

    if (rules.length === 0 && instances.length === 0) {
      highlights.push("No alert rules or instances found.");
    } else {
      highlights.push(`${rules.length} rule(s) configured.`);
      if (firing.length > 0) {
        highlights.push(
          `${firing.length} firing (${criticals.length} critical).`,
        );
      }
      if (resolved.length > 0)
        highlights.push(`${resolved.length} resolved in window.`);
      const topFiring = firing
        .slice(0, 5)
        .map((i) => `${i.title}[${i.severity}]`)
        .join(", ");
      if (topFiring) highlights.push(`Active: ${topFiring}.`);
    }
    return {
      type: "alerts",
      timeRange,
      summary: highlights.join(" "),
      data: {
        rules,
        firingInstances: firing,
        resolvedInstances: resolved,
        highlights,
      },
    };
  }

  // ── IAM ──────────────────────────────────────────────────────────────────────

  private async iamContext(organizationId: string): Promise<TelemetryContext> {
    const timeRange = this.defaultRange();
    const [users, roles] = await Promise.all([
      this.pgQuery<{
        id: string;
        email: string;
        first_name: string;
        last_name: string;
        is_active: boolean;
        last_login_at: string | null;
      }>(
        `SELECT id, email, first_name, last_name, is_active, last_login_at
         FROM users
         WHERE organization_id = $1 AND deleted_at IS NULL
         ORDER BY last_login_at DESC NULLS LAST
         LIMIT 50`,
        [organizationId],
      ),
      this.pgQuery<{ id: string; name: string; description: string | null }>(
        `SELECT id, name, description
         FROM roles
         WHERE organization_id = $1 AND deleted_at IS NULL
         ORDER BY name`,
        [organizationId],
      ),
    ]);

    const active = users.filter((u) => u.is_active).length;
    const neverLoggedIn = users.filter((u) => !u.last_login_at).length;
    const highlights: string[] = [];

    if (users.length === 0) {
      highlights.push("No users found for this organization.");
    } else {
      highlights.push(`${users.length} user(s) — ${active} active.`);
      if (neverLoggedIn > 0)
        highlights.push(`${neverLoggedIn} user(s) have never logged in.`);
      highlights.push(
        `${roles.length} role(s): ${roles.map((r) => r.name).join(", ")}.`,
      );
    }
    return {
      type: "iam",
      timeRange,
      summary: highlights.join(" "),
      data: { users, roles, highlights },
    };
  }

  // ── Tenancy ──────────────────────────────────────────────────────────────────

  private async tenancyContext(
    organizationId: string,
  ): Promise<TelemetryContext> {
    const timeRange = this.defaultRange();
    const [orgs, workspaces] = await Promise.all([
      this.pgQuery<{
        id: string;
        name: string;
        code: string;
        region_id: string | null;
        is_active: boolean;
      }>(
        // organizations PK is organization_id; there is no plan/region/status
        // column (plan → subscriptions, region → region_id, status → is_active).
        `SELECT organization_id AS id, name, code, region_id, is_active
         FROM organizations WHERE organization_id = $1 AND deleted_at IS NULL`,
        [organizationId],
      ),
      this.pgQuery<{
        id: string;
        name: string;
        is_active: boolean;
        created_at: string;
      }>(
        // workspaces PK is workspace_id; status → is_active.
        `SELECT workspace_id AS id, name, is_active, created_at
         FROM workspaces
         WHERE organization_id = $1 AND deleted_at IS NULL
         ORDER BY created_at LIMIT 20`,
        [organizationId],
      ),
    ]);

    const highlights: string[] = [];
    if (orgs.length === 0) {
      highlights.push("Organization not found.");
    } else {
      const org = orgs[0];
      highlights.push(
        `Organization: ${org.name} — code: ${org.code}, region: ${org.region_id ?? "—"}, status: ${org.is_active ? "active" : "inactive"}.`,
      );
      highlights.push(`${workspaces.length} workspace(s) configured.`);
    }
    return {
      type: "tenancy",
      timeRange,
      summary: highlights.join(" "),
      data: { organization: orgs[0] ?? null, workspaces, highlights },
    };
  }

  // ── Notifications ────────────────────────────────────────────────────────────

  private async notificationsContext(
    organizationId: string,
  ): Promise<TelemetryContext> {
    const timeRange = this.defaultRange();
    const channels = await this.pgQuery<{
      id: string;
      name: string;
      type: string;
      enabled: boolean;
      verified: boolean;
      last_tested_at: string | null;
    }>(
      `SELECT id, name, type, enabled, verified, last_tested_at
       FROM notification_channels
       WHERE organization_id = $1 AND deleted_at IS NULL
       ORDER BY type, name`,
      [organizationId],
    );

    const enabled = channels.filter((c) => c.enabled).length;
    const unverified = channels.filter((c) => !c.verified);
    const highlights: string[] = [];

    if (channels.length === 0) {
      highlights.push("No notification channels configured.");
    } else {
      highlights.push(`${channels.length} channel(s) — ${enabled} enabled.`);
      if (unverified.length > 0) {
        highlights.push(
          `Unverified: ${unverified.map((c) => `${c.name}(${c.type})`).join(", ")}.`,
        );
      }
      const byType: Record<string, number> = {};
      for (const c of channels) byType[c.type] = (byType[c.type] ?? 0) + 1;
      highlights.push(
        `Types: ${Object.entries(byType)
          .map(([t, n]) => `${t}(${n})`)
          .join(", ")}.`,
      );
    }
    return {
      type: "notifications",
      timeRange,
      summary: highlights.join(" "),
      data: { channels, highlights },
    };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // Helpers
  // ══════════════════════════════════════════════════════════════════════════

  /** Safe PostgreSQL raw query — returns [] on error or no DataSource */
  private async pgQuery<T>(sql: string, params: unknown[]): Promise<T[]> {
    if (!this.dataSource) return [];
    try {
      return await this.dataSource.query(sql, params);
    } catch (err) {
      this.logger.warn(`PG query failed: ${err}`);
      return [];
    }
  }

  private defaultRange(): { from: Date; to: Date } {
    const now = new Date();
    return { from: new Date(now.getTime() - 60 * 60 * 1000), to: now };
  }

  // ── AI Assistant (LLM Providers) ─────────────────────────────────────────────

  private async aiAssistantContext(
    organizationId: string,
  ): Promise<TelemetryContext> {
    const providers = await this.pgQuery<{
      id: string;
      name: string;
      provider_type: string;
      model_id: string;
      api_key_hint: string;
      is_default: boolean;
      is_active: boolean;
      usage_count: number;
      last_used_at: string | null;
      created_at: string;
    }>(
      `SELECT id, name, provider_type, model_id, api_key_hint,
              is_default, is_active, usage_count, last_used_at, created_at
       FROM llm_providers
       WHERE organization_id = $1
       ORDER BY is_default DESC, is_active DESC, name`,
      [organizationId],
    ).catch(() => [] as { id: string; name: string; provider_type: string; model_id: string; api_key_hint: string; is_default: boolean; is_active: boolean; usage_count: number; last_used_at: string | null; created_at: string }[]);

    const now = new Date();
    const timeRange = { from: new Date(now.getTime() - 24 * 60 * 60 * 1000), to: now };

    const active = providers.filter((p) => p.is_active);
    const defaultProvider = providers.find((p) => p.is_default);
    const totalUsage = providers.reduce((sum, p) => sum + Number(p.usage_count), 0);

    const highlights: string[] = [
      `${providers.length} LLM provider(s) configured: ${active.length} active.`,
    ];
    if (defaultProvider) {
      highlights.push(`Default model: ${defaultProvider.name} (${defaultProvider.model_id}).`);
    } else {
      highlights.push("No default provider set — chat will fail until one is configured.");
    }
    if (totalUsage > 0) {
      highlights.push(`Total requests processed: ${totalUsage.toLocaleString()}.`);
    }
    if (active.length === 0) {
      highlights.push("WARNING: No active LLM providers — AI assistant is non-functional.");
    }

    return {
      type: "ai-assistant",
      timeRange,
      summary: highlights.join(" "),
      data: { providers, highlights },
    };
  }

  // ── System Setup ─────────────────────────────────────────────────────────────

  private async systemSetupContext(
    organizationId: string,
  ): Promise<TelemetryContext> {
    const [channels, providers] = await Promise.allSettled([
      this.pgQuery<{ id: string; type: string; enabled: boolean; verified: boolean }>(
        `SELECT id, type, enabled, verified
         FROM notification_channels
         WHERE organization_id = $1 AND deleted_at IS NULL`,
        [organizationId],
      ),
      this.pgQuery<{ id: string; provider_type: string; is_active: boolean }>(
        `SELECT id, provider_type, is_active
         FROM llm_providers
         WHERE organization_id = $1`,
        [organizationId],
      ),
    ]);

    const now = new Date();
    const timeRange = { from: new Date(now.getTime() - 24 * 60 * 60 * 1000), to: now };

    const channelRows = channels.status === "fulfilled" ? channels.value : [];
    const providerRows = providers.status === "fulfilled" ? providers.value : [];

    const activeChannels = channelRows.filter((c) => c.enabled && c.verified);
    const activeProviders = providerRows.filter((p) => p.is_active);

    const highlights: string[] = [
      `Notification channels: ${channelRows.length} total, ${activeChannels.length} active & verified.`,
      `LLM providers (BYOLLM): ${providerRows.length} total, ${activeProviders.length} active.`,
    ];
    if (channelRows.length === 0) {
      highlights.push("No notification channels configured.");
    }
    if (activeProviders.length === 0) {
      highlights.push("No active LLM provider — configure one to enable the AI assistant.");
    }

    return {
      type: "system-setup",
      timeRange,
      summary: highlights.join(" "),
      data: {
        notificationChannels: channelRows,
        llmProviders: providerRows,
        highlights,
      },
    };
  }

  // ── Account Contexts (user-scoped) ───────────────────────────────────────────

  private async accountContext(
    userId: string,
    organizationId: string,
    contextType: ContextType,
  ): Promise<TelemetryContext> {
    const now = new Date();
    const timeRange = { from: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000), to: now };

    const [userRow, sessionRows] = await Promise.allSettled([
      this.pgQuery<{
        id: string;
        email: string;
        first_name: string;
        last_name: string;
        is_mfa_enabled: boolean;
        last_login_at: string | null;
        status: string;
        created_at: string;
      }>(
        `SELECT u.id, u.email, u.first_name, u.last_name,
                u.is_mfa_enabled, u.last_login_at, u.status, u.created_at
         FROM users u
         WHERE u.id = $1 AND u.organization_id = $2`,
        [userId, organizationId],
      ),
      this.pgQuery<{
        id: string;
        ip_address: string;
        user_agent: string;
        created_at: string;
        last_active_at: string;
      }>(
        `SELECT id, ip_address, user_agent, created_at, last_active_at
         FROM user_sessions
         WHERE user_id = $1 AND expires_at > NOW()
         ORDER BY last_active_at DESC
         LIMIT 20`,
        [userId],
      ).catch(() => [] as { id: string; ip_address: string; user_agent: string; created_at: string; last_active_at: string }[]),
    ]);

    const user = userRow.status === "fulfilled" ? userRow.value[0] : null;
    const sessions = sessionRows.status === "fulfilled" ? sessionRows.value : [];

    const highlights: string[] = [];

    if (user) {
      highlights.push(`User: ${user.email} (${user.status}).`);
      highlights.push(`MFA: ${user.is_mfa_enabled ? "enabled" : "DISABLED — security risk"}.`);
      if (user.last_login_at) {
        highlights.push(`Last login: ${new Date(user.last_login_at).toISOString()}.`);
      }
    }

    if (contextType === "account-sessions") {
      highlights.push(`Active sessions: ${sessions.length}.`);
      if (sessions.length > 5) {
        highlights.push(`High number of concurrent sessions (${sessions.length}) — review for unauthorized access.`);
      }
    }

    return {
      type: contextType,
      timeRange,
      summary: highlights.join(" ") || `Account context for user ${userId}.`,
      data: {
        user,
        activeSessions: contextType === "account-sessions" ? sessions : undefined,
        highlights,
      },
    };
  }

  /**
   * Alert Rule Templates — a compiled-in, GLOBAL library (not tenant/time
   * scoped). Reports catalog coverage so the model can reason about available
   * templates.
   */
  private async alertRuleTemplatesContext(
    contextType: ContextType,
    timeRange: { from: Date; to: Date },
  ): Promise<TelemetryContext> {
    const total = getTotalRuleCount();
    const byCategory = getRuleCountByCategory();
    const categories = getAllCategories().map((c) => c.name ?? String(c));
    return {
      type: contextType,
      timeRange,
      summary:
        `Alert rule template library (global catalog): ${total} templates across ` +
        `${categories.length} categories. By category: ${this.kv(byCategory as Record<string, number>)}.`,
      data: { total, byCategory, categories },
    };
  }

  /** Render a {k: n} map as "k=n, k2=n2" for compact summaries. */
  private kv(map: Record<string, number>): string {
    const entries = Object.entries(map);
    if (!entries.length) return "none";
    return entries.map(([k, v]) => `${k}=${v}`).join(", ");
  }

  private empty(
    contextType: ContextType,
    timeRange: { from: Date; to: Date },
  ): TelemetryContext {
    return {
      type: contextType,
      timeRange,
      summary:
        `[SYSTEM] No data found in the "${contextType}" data source for the period ${fmtCH(timeRange.from)} → ${fmtCH(timeRange.to)}. ` +
        `Tell the user there is no recorded data in this time window and suggest adjusting the time range or checking if the relevant monitors/services are configured.`,
      data: { available: false, rowCount: 0 },
    };
  }

  /** Used when the data source itself is unreachable (connection down, timeout, exception) */
  private unavailable(
    contextType: ContextType,
    timeRange: { from: Date; to: Date },
    reason: string,
  ): TelemetryContext {
    return {
      type: contextType,
      timeRange,
      summary:
        `[SYSTEM] The data source for context "${contextType}" is currently unavailable. Reason: ${reason}. ` +
        `Inform the user that the monitoring backend cannot be reached at this moment and data cannot be retrieved. ` +
        `Do NOT ask the user to provide data manually — this is a system connectivity issue.`,
      data: { available: false, reason },
    };
  }
}
