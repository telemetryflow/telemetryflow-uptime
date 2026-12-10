import { Injectable, Inject, Logger } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { ConfigService } from "@nestjs/config";
import { InjectDataSource } from "@nestjs/typeorm";
import { DataSource } from "typeorm";
import {
  IAlertRuleRepository,
  ALERT_RULE_REPOSITORY,
} from "../../domain/repositories/IAlertRuleRepository";
import {
  IAlertInstanceRepository,
  ALERT_INSTANCE_REPOSITORY,
} from "../../domain/repositories/IAlertInstanceRepository";
import { AlertRule, AlertRuleState } from "../../domain/aggregates/AlertRule";
import {
  AlertInstance,
  AlertInstanceStatus,
} from "../../domain/aggregates/AlertInstance";
import { NotificationChannelService } from "../../application/services/NotificationChannel.service";
import { EventBus } from "@nestjs/cqrs";
import { AlertTriggeredEvent } from "../../domain/events/AlertTriggered.event";
import { AlertResolvedEvent } from "../../domain/events/AlertResolved.event";
import type { AlertNotification } from "../services/INotificationSender";
import {
  ALERT_SNAPSHOT_SERVICE,
  IAlertSnapshotService,
} from "../services/AlertSnapshotService";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";

@Injectable()
export class AlertEvaluationScheduler {
  private readonly logger = new Logger(AlertEvaluationScheduler.name);

  constructor(
    private readonly configService: ConfigService,
    @Inject(ALERT_RULE_REPOSITORY)
    private readonly alertRuleRepository: IAlertRuleRepository,
    @Inject(ALERT_INSTANCE_REPOSITORY)
    private readonly alertInstanceRepository: IAlertInstanceRepository,
    private readonly notificationChannelService: NotificationChannelService,
    private readonly clickhouseService: ClickHouseService,
    @InjectDataSource() private readonly dataSource: DataSource,
    @Inject(ALERT_SNAPSHOT_SERVICE)
    private readonly snapshotService: IAlertSnapshotService,
    // Auto-RCA / auto-postmortem are decoupled: the scheduler publishes
    // AlertTriggered/AlertResolved on the CQRS bus; the IRM module subscribes.
    private readonly eventBus: EventBus,
  ) {}

  private publishTriggered(instance: AlertInstance): void {
    this.eventBus.publish(
      new AlertTriggeredEvent(
        instance.getAlertRuleId(),
        instance.getId(),
        instance.getOrganizationId(),
        instance.getSeverity(),
        instance.getTitle(),
        instance.getDescription(),
        instance.getCurrentValue(),
        instance.getThreshold(),
        instance.getLabels(),
      ),
    );
  }

  private publishResolved(instance: AlertInstance): void {
    this.eventBus.publish(
      new AlertResolvedEvent(
        instance.getAlertRuleId(),
        instance.getId(),
        instance.getOrganizationId(),
        "auto",
      ),
    );
  }

  /**
   * Evaluate all enabled alert rules every minute.
   * For each rule:
   * 1. Execute the rule's query to get current metric values
   * 2. Evaluate conditions against current values
   * 3. Create/update AlertInstances accordingly
   * 4. Send notifications for newly triggered alerts
   */
  @Cron(CronExpression.EVERY_MINUTE)
  async handleAlertEvaluation(): Promise<void> {
    if (!this.isSchedulerEnabled()) {
      this.logger.debug("Alert evaluation scheduler is disabled");
      return;
    }

    this.logger.log("Starting alert evaluation cycle...");
    const startTime = Date.now();

    try {
      // Fetch all organizations that have enabled rules
      // For now, we evaluate all enabled rules across organizations
      const organizations = await this.getOrganizationsWithEnabledRules();

      let totalEvaluated = 0;
      let totalTriggered = 0;
      let totalResolved = 0;

      for (const orgId of organizations) {
        const result = await this.evaluateOrganizationRules(orgId);
        totalEvaluated += result.evaluated;
        totalTriggered += result.triggered;
        totalResolved += result.resolved;
      }

      const elapsed = Date.now() - startTime;
      this.logger.log(
        `Alert evaluation cycle completed in ${elapsed}ms: ` +
          `${totalEvaluated} rules evaluated, ${totalTriggered} triggered, ${totalResolved} resolved`,
      );
    } catch (error) {
      this.logger.error(
        `Alert evaluation cycle failed: ${error.message}`,
        error.stack,
      );
    }
  }

  /**
   * Clean up stale alert instances every hour.
   * Resolves instances whose rules have been disabled or deleted.
   */
  @Cron(CronExpression.EVERY_HOUR)
  async handleStaleInstanceCleanup(): Promise<void> {
    if (!this.isSchedulerEnabled()) return;

    this.logger.log("Starting stale alert instance cleanup...");

    try {
      const organizations = await this.getOrganizationsWithEnabledRules();

      for (const orgId of organizations) {
        const activeInstances =
          await this.alertInstanceRepository.findActiveByOrganization(orgId);

        for (const instance of activeInstances) {
          const rule = await this.alertRuleRepository.findById(
            instance.getAlertRuleId(),
          );

          // Auto-resolve if rule was deleted or disabled
          if (!rule || !rule.isEnabled()) {
            instance.resolve("auto", undefined, "Rule disabled or deleted");
            await this.alertInstanceRepository.save(instance);
            this.publishResolved(instance);
            this.logger.log(
              `Auto-resolved stale instance ${instance.getId()} (rule: ${instance.getAlertRuleId()})`,
            );
          }
        }
      }

      this.logger.log("Stale alert instance cleanup completed");
    } catch (error) {
      this.logger.error(
        `Stale instance cleanup failed: ${error.message}`,
        error.stack,
      );
    }
  }

  /**
   * Evaluate all enabled rules for a given organization.
   */
  private async evaluateOrganizationRules(
    organizationId: string,
  ): Promise<{ evaluated: number; triggered: number; resolved: number }> {
    const rules =
      await this.alertRuleRepository.findEnabledByOrganization(organizationId);

    let evaluated = 0;
    let triggered = 0;
    let resolved = 0;

    for (const rule of rules) {
      try {
        const result = await this.evaluateSingleRule(rule);
        evaluated++;
        if (result === "triggered") triggered++;
        if (result === "resolved") resolved++;
      } catch (error) {
        this.logger.error(
          `Failed to evaluate rule ${rule.getId()} (${rule.getName()}): ${error.message}`,
        );
        rule.markError();
        await this.alertRuleRepository.save(rule);
      }
    }

    return { evaluated, triggered, resolved };
  }

  /**
   * Evaluate a single alert rule.
   * Returns the result state: 'triggered', 'resolved', 'pending', or 'ok'
   */
  private async evaluateSingleRule(
    rule: AlertRule,
  ): Promise<"triggered" | "resolved" | "pending" | "ok"> {
    // Step 1: Execute the rule's query to get current metric values
    // dynamicLabels carries runtime context (e.g. monitor name) for template rendering
    const dynamicLabels: Record<string, string> = {};
    const values = await this.executeRuleQuery(rule, dynamicLabels);

    // Step 2: Evaluate conditions
    const { shouldTrigger } = rule.evaluate(values);

    // Step 3: Find existing active instances for this rule
    const activeInstances =
      await this.alertInstanceRepository.findActiveByAlertRule(rule.getId());

    if (shouldTrigger) {
      return this.handleTrigger(rule, activeInstances, values, dynamicLabels);
    } else {
      return this.handleResolve(rule, activeInstances);
    }
  }

  /**
   * Handle a rule that should trigger.
   * Creates new AlertInstance if none exists, or updates existing one.
   */
  private async handleTrigger(
    rule: AlertRule,
    activeInstances: AlertInstance[],
    values: Record<string, number>,
    dynamicLabels: Record<string, string> = {},
  ): Promise<"triggered" | "pending"> {
    const conditions = rule.getConditions();
    const firstCondition = conditions[0];
    const currentValue = firstCondition
      ? values[firstCondition.metric] || 0
      : 0;
    const threshold = firstCondition ? firstCondition.threshold : 0;

    if (activeInstances.length > 0) {
      // Update existing instance with new value
      for (const instance of activeInstances) {
        instance.updateValue(currentValue);
        await this.alertInstanceRepository.save(instance);
        // Refresh the snapshot so the trend line GROWS with each evaluation —
        // previously the chart froze at the single fire-time point and the
        // polyline (1 point) rendered no visible line at all.
        await this.generateSnapshotFor(rule, instance, currentValue, threshold);
      }

      // If rule was pending, check if forDuration has elapsed
      if (rule.getState() === AlertRuleState.PENDING) {
        const forDurationMs = this.parseDuration(rule.getForDuration());
        const lastEvaluated = rule.getLastEvaluatedAt();
        if (
          lastEvaluated &&
          Date.now() - lastEvaluated.getTime() >= forDurationMs
        ) {
          rule.trigger(activeInstances[0].getId(), currentValue, threshold);
          await this.alertRuleRepository.save(rule);
          await this.sendNotifications(rule, activeInstances[0]);
          this.publishTriggered(activeInstances[0]);
          return "triggered";
        }
      }

      return "pending";
    }

    // Merge static rule labels with runtime context (e.g. monitor name from query)
    const mergedLabels = { ...rule.getLabels(), ...dynamicLabels };

    // Create new AlertInstance with rendered annotation templates
    const renderedAnnotations = this.renderAnnotations(
      rule.getAnnotations(),
      mergedLabels,
      currentValue,
    );
    const instance = AlertInstance.create({
      alertRuleId: rule.getId(),
      organizationId: rule.getOrganizationId(),
      severity: rule.getSeverity(),
      priority: rule.getPriority().toString(),
      title: rule.getName(),
      description: rule.getDescription() || `Alert: ${rule.getName()}`,
      caption: rule.getCaption(),
      currentValue,
      threshold,
      labels: mergedLabels,
      annotations: renderedAnnotations,
      workspaceId: rule.getWorkspaceId(),
      policy: rule.getPolicy()?.toJSON(),
      impactedResources: rule.getImpactedResources(),
      tags: rule.getTags().map((t) => t.toJSON()),
      query: rule.getQueryString(),
      queryLanguage: rule.getQueryLanguage(),
    });

    // Generate a visual snapshot artifact for this firing instance.
    await this.generateSnapshotFor(rule, instance, currentValue, threshold);

    await this.alertInstanceRepository.save(instance);

    // Check forDuration — if 0 or very short, trigger immediately
    const forDurationMs = this.parseDuration(rule.getForDuration());
    if (forDurationMs <= 60000) {
      // Trigger immediately for rules with ≤1m forDuration
      rule.trigger(instance.getId(), currentValue, threshold);
      await this.alertRuleRepository.save(rule);
      await this.sendNotifications(rule, instance);
      this.publishTriggered(instance);
      return "triggered";
    } else {
      // Mark as pending, will trigger after forDuration elapses
      rule.markPending();
      await this.alertRuleRepository.save(rule);
      return "pending";
    }
  }

  /**
   * Handle a rule whose conditions are no longer met.
   * Resolves any active instances.
   */
  private async handleResolve(
    rule: AlertRule,
    activeInstances: AlertInstance[],
  ): Promise<"resolved" | "ok"> {
    if (activeInstances.length === 0 && rule.getState() === AlertRuleState.OK) {
      return "ok";
    }

    // Resolve all active instances
    for (const instance of activeInstances) {
      instance.resolve("auto", undefined, "Condition no longer met");
      await this.alertInstanceRepository.save(instance);

      // Send resolve notification if channels support it
      await this.sendResolveNotification(rule, instance);

      // Fire-and-forget: auto-draft a postmortem for long-running incidents.
      this.publishResolved(instance);
    }

    // Reset rule state
    rule.resolve();
    await this.alertRuleRepository.save(rule);

    return activeInstances.length > 0 ? "resolved" : "ok";
  }

  /**
   * Execute the rule's query against its data source and return the current
   * value of every condition metric.
   *
   * TFO-Uptime rules are condition-based and scoped to two targets:
   * - `uptime`      → ClickHouse `uptime_checks` (monitor check results)
   * - `status-page` → PostgreSQL `status_pages` / `status_page_incidents`
   *
   * A metric with no real data in the window is left ABSENT (never fabricated)
   * so a rule can never fire on synthetic signal.
   */
  private async executeRuleQuery(
    rule: AlertRule,
    dynamicLabels: Record<string, string> = {},
  ): Promise<Record<string, number>> {
    const values: Record<string, number> = {};

    // Default source context for EVERY rule: the rule name is the only
    // always-available context (target-specific queries refine it below with
    // the monitor / status-page label).
    dynamicLabels["source"] = rule.getName();

    const target = rule.getQueryTarget() || rule.getSourceType() || "uptime";

    if (target === "uptime") {
      await this.executeUptimeMetrics(rule, values, dynamicLabels);
    } else if (target === "status-page") {
      await this.executeStatusPageMetrics(rule, values, dynamicLabels);
    } else {
      this.logger.warn(
        `[SKIPPED] Rule "${rule.getName()}" has unsupported target "${target}" — ` +
          `TFO-Uptime evaluates only "uptime" and "status-page" rules.`,
      );
    }

    return values;
  }

  /**
   * Evaluate uptime metrics from ClickHouse `uptime_checks`.
   *
   * Supported condition metrics (each computed per monitor; the worst monitor
   * drives the value and is exposed via the `monitor` / `monitor_id` labels):
   * - `uptime_monitors_down`        monitors whose latest check failed (count)
   * - `uptime_availability_percent` lowest availability (%) in the window
   * - `uptime_response_time_ms`     slowest average response time (ms)
   * - `ssl_days_remaining`          fewest days until a certificate expires
   */
  private async executeUptimeMetrics(
    rule: AlertRule,
    values: Record<string, number>,
    dynamicLabels: Record<string, string>,
  ): Promise<void> {
    const conditions = rule.getConditions();
    const wanted = new Set(conditions.map((c) => c.metric));
    const orgId = rule.getOrganizationId();
    const table = this.clickhouseService.qualifyTable("uptime_checks");
    const windowMinutes = Math.max(rule.getTimeWindow() || 5, 5);

    const needsWindowStats =
      wanted.has("uptime_monitors_down") ||
      wanted.has("uptime_availability_percent") ||
      wanted.has("uptime_response_time_ms");

    if (needsWindowStats) {
      try {
        const client = this.clickhouseService.getClient();
        const result = await client.query({
          query: `
            SELECT
              monitor_id,
              any(monitor_name) AS monitor_name,
              count() AS total_checks,
              countIf(status = 'success') AS ok_checks,
              avgIf(response_time, status = 'success') AS avg_response_ms,
              argMax(toString(status), checked_at) AS last_status
            FROM ${table}
            WHERE organization_id = {orgId:String}
              AND checked_at >= now64(3) - INTERVAL {windowMinutes:UInt32} MINUTE
            GROUP BY monitor_id
          `,
          query_params: { orgId, windowMinutes },
          format: "JSONEachRow",
        });
        const rows = (await result.json()) as Array<{
          monitor_id: string;
          monitor_name: string;
          total_checks: string | number;
          ok_checks: string | number;
          avg_response_ms: string | number | null;
          last_status: string;
        }>;

        if (rows.length > 0) {
          const label = (r: { monitor_id: string; monitor_name: string }) => {
            dynamicLabels["monitor"] = r.monitor_name || r.monitor_id;
            dynamicLabels["monitor_id"] = r.monitor_id;
          };

          if (wanted.has("uptime_monitors_down")) {
            const down = rows.filter((r) => r.last_status !== "success");
            values["uptime_monitors_down"] = down.length;
            if (down.length > 0) label(down[0]);
          }

          if (wanted.has("uptime_availability_percent")) {
            const scored = rows
              .filter((r) => Number(r.total_checks) > 0)
              .map((r) => ({
                row: r,
                pct: (Number(r.ok_checks) / Number(r.total_checks)) * 100,
              }))
              .sort((a, b) => a.pct - b.pct);
            if (scored.length > 0) {
              values["uptime_availability_percent"] =
                Math.round(scored[0].pct * 1000) / 1000;
              label(scored[0].row);
            }
          }

          if (wanted.has("uptime_response_time_ms")) {
            const timed = rows
              .filter((r) => r.avg_response_ms !== null && r.avg_response_ms !== undefined)
              .map((r) => ({ row: r, ms: Number(r.avg_response_ms) }))
              .filter((x) => Number.isFinite(x.ms))
              .sort((a, b) => b.ms - a.ms);
            if (timed.length > 0) {
              values["uptime_response_time_ms"] = Math.round(timed[0].ms);
              label(timed[0].row);
            }
          }
        }
      } catch (err: any) {
        this.logger.error(
          `Failed to query uptime window stats for rule "${rule.getName()}": ${err.message}`,
        );
      }
    }

    if (wanted.has("ssl_days_remaining")) {
      try {
        const client = this.clickhouseService.getClient();
        // Latest min ssl_days_remaining per monitor (last 25h, ssl checks only).
        const result = await client.query({
          query: `
            SELECT
              monitor_id,
              any(monitor_name) AS monitor_name,
              min(ssl_days_remaining) AS min_ssl_days
            FROM ${table}
            WHERE organization_id = {orgId:String}
              AND checked_at >= now64(3) - INTERVAL 25 HOUR
              AND ssl_days_remaining >= 0
            GROUP BY monitor_id
            ORDER BY min_ssl_days ASC
          `,
          query_params: { orgId },
          format: "JSONEachRow",
        });
        const rows = (await result.json()) as Array<{
          monitor_id: string;
          monitor_name: string;
          min_ssl_days: string | number;
        }>;
        if (rows.length > 0) {
          // The worst (minimum) value across all monitors drives the rule.
          values["ssl_days_remaining"] = Number(rows[0].min_ssl_days);
          dynamicLabels["monitor"] = rows[0].monitor_name || rows[0].monitor_id;
          dynamicLabels["monitor_id"] = rows[0].monitor_id;
        }
      } catch (err: any) {
        this.logger.error(
          `Failed to query uptime SSL data for rule "${rule.getName()}": ${err.message}`,
        );
      }
    }

    for (const metric of wanted) {
      if (!(metric in values)) {
        this.logger.debug(
          `[NO-DATA] Uptime metric "${metric}" for rule "${rule.getName()}" has no ` +
            `data in the window (or is unsupported) — not evaluated.`,
        );
      }
    }
  }

  /**
   * Evaluate status-page metrics from PostgreSQL.
   *
   * Supported condition metrics:
   * - `status_page_open_incidents`  unresolved, non-maintenance incidents
   * - `status_page_outage_pages`    status pages reporting partial/major outage
   */
  private async executeStatusPageMetrics(
    rule: AlertRule,
    values: Record<string, number>,
    dynamicLabels: Record<string, string>,
  ): Promise<void> {
    const wanted = new Set(rule.getConditions().map((c) => c.metric));
    const orgId = rule.getOrganizationId();

    try {
      if (wanted.has("status_page_open_incidents")) {
        const rows: Array<{ title: string; page_name: string }> =
          await this.dataSource.query(
            `SELECT i.title AS title, sp.title AS page_name
               FROM status_page_incidents i
               JOIN status_pages sp ON sp.id = i.status_page_id
              WHERE i.organization_id = $1
                AND i.is_scheduled_maintenance = false
                AND i.resolved_at IS NULL
                AND i.status::text NOT IN ('resolved', 'completed')
              ORDER BY i.started_at DESC`,
            [orgId],
          );
        values["status_page_open_incidents"] = rows.length;
        if (rows.length > 0) {
          dynamicLabels["status_page"] = rows[0].page_name;
          dynamicLabels["incident"] = rows[0].title;
        }
      }

      if (wanted.has("status_page_outage_pages")) {
        const rows: Array<{ title: string }> = await this.dataSource.query(
          `SELECT title
             FROM status_pages
            WHERE organization_id = $1
              AND deleted_at IS NULL
              AND overall_status::text IN ('partial_outage', 'major_outage')
            ORDER BY title`,
          [orgId],
        );
        values["status_page_outage_pages"] = rows.length;
        if (rows.length > 0) dynamicLabels["status_page"] = rows[0].title;
      }
    } catch (err: any) {
      this.logger.error(
        `Failed to query status-page metrics for rule "${rule.getName()}": ${err.message}`,
      );
    }

    for (const metric of wanted) {
      if (!(metric in values)) {
        this.logger.debug(
          `[NO-DATA] Status-page metric "${metric}" for rule "${rule.getName()}" is unsupported or errored — not evaluated.`,
        );
      }
    }
  }


  /**
   * Send firing notifications for a triggered alert.
   */
  private async sendNotifications(
    rule: AlertRule,
    instance: AlertInstance,
  ): Promise<void> {
    const channels = rule.getNotificationChannels();
    if (channels.length === 0) {
      this.logger.debug(
        `No notification channels configured for rule ${rule.getId()}`,
      );
      return;
    }

    const channelIds = channels.map((c) => c.channelId);
    const notification: AlertNotification = {
      alertInstanceId: instance.getId(),
      alertRuleId: rule.getId(),
      alertRuleName: rule.getName(),
      severity: rule.getSeverity(),
      priority: instance.getPriority().toString(),
      status: "firing",
      title: `[${rule.getSeverity().toUpperCase()}] ${rule.getName()}`,
      description:
        rule.getDescription() || `Alert triggered: ${rule.getName()}`,
      caption: instance.getCaption(),
      query: instance.getQuery(),
      queryLanguage: instance.getQueryLanguage(),
      currentValue: instance.getCurrentValue(),
      threshold: instance.getThreshold(),
      labels: instance.getLabels(),
      annotations: instance.getAnnotations(),
      tags: instance.getTags().map((t) => t.toJSON()),
      impactedResources: instance.getImpactedResources(),
      policy: instance.getPolicy()?.toJSON(),
      snapshotUrl: instance.getSnapshotUrl(),
      snapshotGeneratedAt: instance.getSnapshotGeneratedAt(),
      startsAt: instance.getStartsAt(),
      organizationId: rule.getOrganizationId(),
      fingerprint: instance.getFingerprint(),
    };

    // Inline snapshot SVG for channels that can embed it (email/webhook).
    await this.attachInlineSnapshot(notification, instance);

    try {
      const results =
        await this.notificationChannelService.sendAlertNotification(
          notification,
          channelIds,
        );

      for (const result of results) {
        if (result.success) {
          instance.recordNotificationSent(result.channelId);
          this.logger.log(
            `Notification sent to channel ${result.channelId} for alert ${instance.getId()}`,
          );
        } else {
          this.logger.error(
            `Failed to send notification to channel ${result.channelId}: ${result.error}`,
          );
        }
      }

      await this.alertInstanceRepository.save(instance);
    } catch (error) {
      this.logger.error(
        `Failed to send notifications for alert ${instance.getId()}: ${error.message}`,
      );
    }
  }

  /**
   * Generate (or regenerate) a snapshot image artifact for a firing alert
   * instance and record its URL on the instance. Failures are non-fatal — the
   * alert still fires without a snapshot.
   */
  private async generateSnapshotFor(
    rule: AlertRule,
    instance: AlertInstance,
    currentValue: number,
    threshold: number,
  ): Promise<void> {
    try {
      // Derive the trend window from the real retained history span so the
      // x-axis time labels are truthful; fall back to 1h when there are fewer
      // than two samples (or the span is degenerate).
      const history = instance.getValueHistory();
      let windowMs = 3_600_000;
      if (history.length >= 2) {
        const span =
          Date.parse(history[history.length - 1].ts) -
          Date.parse(history[0].ts);
        if (Number.isFinite(span) && span > 0) {
          windowMs = span;
        }
      }

      // Capture the exact renderer input as metadata so the snapshot can be
      // reproduced identically after the SVG file is cleaned up by retention.
      const snapshotInput = {
        title: `[${rule.getSeverity().toUpperCase()}] ${rule.getName()}`,
        severity: rule.getSeverity(),
        priority: instance.getPriority().toString(),
        caption: instance.getCaption(),
        currentValue,
        threshold,
        metricLabel: rule.getQueryString() || rule.getName(),
        series: this.recentSeriesFor(instance),
        firedAt: instance.getStartsAt().toISOString(),
        // Window the trend represents (real history span, default 1h) so the
        // x-axis time labels are real.
        windowMs,
        ruleName: rule.getName(),
        // Real context so the snapshot identifies WHERE/WHAT fired (no fabrication).
        status: String(instance.getStatus()),
        labels: instance.getLabels(),
        tags: instance
          .getTags()
          .map((t) => (t.getValue() ? `${t.getKey()}: ${t.getValue()}` : t.getKey()))
          .filter(Boolean),
        impactedResources: instance.getImpactedResources(),
        durationMs: instance.getDuration(),
      };
      const result = await this.snapshotService.generate(snapshotInput, {
        organizationId: instance.getOrganizationId(),
        alertInstanceId: instance.getId(),
      });
      // Persist the raw input alongside the URL for later reproduction.
      instance.recordSnapshot(result.url, result.generatedAt, snapshotInput);
    } catch (error) {
      const msg = error instanceof Error ? error.message : "unknown";
      this.logger.warn(
        `Failed to generate snapshot for instance ${instance.getId()}: ${msg}`,
      );
      instance.markSnapshotFailed();
    }
  }

  /**
   * Attach inline SVG content to a notification payload so email/webhook
   * channels can embed the snapshot without an extra fetch. Non-fatal.
   */
  private async attachInlineSnapshot(
    notification: AlertNotification,
    instance: AlertInstance,
  ): Promise<void> {
    if (!instance.getSnapshotUrl()) return;
    try {
      const content = await this.snapshotService.readContent({
        organizationId: instance.getOrganizationId(),
        alertInstanceId: instance.getId(),
      });
      if (content) {
        notification.snapshotSvg = content.svg;
      }
    } catch {
      // Inline embedding is best-effort; URL is already on the payload.
    }
  }

  /**
   * Recent series for the snapshot trend line, drawn from the instance's
   * retained real per-evaluation value history. Falls back to a single point
   * (the current value) for a brand-new alert with no history yet.
   */
  private recentSeriesFor(instance: AlertInstance): number[] {
    const history = instance.getValueHistory();
    if (history.length > 0) return history.map((s) => s.value);
    return [instance.getCurrentValue()];
  }

  /**
   * Send resolve notifications when an alert is resolved.
   */
  private async sendResolveNotification(
    rule: AlertRule,
    instance: AlertInstance,
  ): Promise<void> {
    const channels = rule.getNotificationChannels();
    const resolveChannels = channels.filter((c) => c.sendOnResolve);

    if (resolveChannels.length === 0) return;

    const channelIds = resolveChannels.map((c) => c.channelId);
    const notification: AlertNotification = {
      alertInstanceId: instance.getId(),
      alertRuleId: rule.getId(),
      alertRuleName: rule.getName(),
      severity: rule.getSeverity(),
      priority: instance.getPriority().toString(),
      status: "resolved",
      title: `[RESOLVED] ${rule.getName()}`,
      description: `Alert resolved: ${rule.getName()}`,
      caption: instance.getCaption(),
      query: instance.getQuery(),
      queryLanguage: instance.getQueryLanguage(),
      currentValue: instance.getCurrentValue(),
      threshold: instance.getThreshold(),
      labels: instance.getLabels(),
      annotations: instance.getAnnotations(),
      tags: instance.getTags().map((t) => t.toJSON()),
      impactedResources: instance.getImpactedResources(),
      policy: instance.getPolicy()?.toJSON(),
      snapshotUrl: instance.getSnapshotUrl(),
      snapshotGeneratedAt: instance.getSnapshotGeneratedAt(),
      startsAt: instance.getStartsAt(),
      endsAt: instance.getEndsAt(),
      organizationId: rule.getOrganizationId(),
      fingerprint: instance.getFingerprint(),
    };

    try {
      await this.notificationChannelService.sendAlertNotification(
        notification,
        channelIds,
      );
    } catch (error) {
      this.logger.error(
        `Failed to send resolve notification for alert ${instance.getId()}: ${error.message}`,
      );
    }
  }

  /**
   * Get all organization IDs that have at least one enabled alert rule.
   * Queries the database for distinct organization IDs with enabled rules.
   * Falls back to DEFAULT_ORGANIZATION_ID if no rules are found.
   */
  private async getOrganizationsWithEnabledRules(): Promise<string[]> {
    try {
      // Query distinct organization IDs from alert_rules where enabled = true
      const organizations =
        await this.alertRuleRepository.findOrganizationsWithEnabledRules();

      if (organizations.length > 0) {
        this.logger.debug(
          `Found ${organizations.length} organization(s) with enabled rules: ${organizations.join(", ")}`,
        );
        return organizations;
      }

      // Fallback to default organization if no enabled rules found
      const defaultOrgId = this.configService.get<string>(
        "DEFAULT_ORGANIZATION_ID",
        "default",
      );
      this.logger.debug(
        `No enabled rules found, using default organization: ${defaultOrgId}`,
      );
      return [defaultOrgId];
    } catch (error) {
      this.logger.error(
        `Failed to fetch organizations with enabled rules: ${error.message}`,
        error.stack,
      );
      // Fallback to default organization on error
      const defaultOrgId = this.configService.get<string>(
        "DEFAULT_ORGANIZATION_ID",
        "default",
      );
      return [defaultOrgId];
    }
  }

  /**
   * Parse duration string (e.g., "5m", "1h", "30s") to milliseconds.
   */
  private parseDuration(duration: string): number {
    const match = duration.match(/^(\d+)(s|m|h|d)$/);
    if (!match) return 300000; // Default 5 minutes

    const value = parseInt(match[1], 10);
    const unit = match[2];

    switch (unit) {
      case "s":
        return value * 1000;
      case "m":
        return value * 60 * 1000;
      case "h":
        return value * 3600 * 1000;
      case "d":
        return value * 86400 * 1000;
      default:
        return 300000;
    }
  }

  /**
   * Render Prometheus-style annotation templates with real labels and value.
   * Replaces {{ $labels.xxx }} and {{ $value }} in annotation strings.
   */
  private renderAnnotations(
    annotations: Record<string, string>,
    labels: Record<string, string>,
    value: number,
  ): Record<string, string> {
    const rendered: Record<string, string> = {};
    for (const [key, template] of Object.entries(annotations)) {
      rendered[key] = template
        .replace(
          /\{\{\s*\$labels\.(\w+)\s*\}\}/g,
          (_, k) => labels[k] ?? `$labels.${k}`,
        )
        .replace(
          /\{\{\s*\$value\s*\|\s*printf\s+"[^"]*"\s*\}\}/g,
          () => value.toFixed(2),
        )
        .replace(/\{\{\s*\$value\s*\}\}/g, () => value.toFixed(2));
    }
    return rendered;
  }

  private isSchedulerEnabled(): boolean {
    return this.configService.get<boolean>("ALERT_SCHEDULER_ENABLED", true);
  }

}
