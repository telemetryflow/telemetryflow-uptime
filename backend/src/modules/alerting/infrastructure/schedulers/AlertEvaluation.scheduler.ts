import { Injectable, Inject, Logger } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { ConfigService } from "@nestjs/config";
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
   * Execute the rule's query against the telemetry data source.
   * Returns a map of metric names to their current values.
   *
   * Query execution pipeline:
   * - TFQL queries → ClickHouse log counts
   * - PromQL-style queries → ClickHouse metrics (via TFO-Agents)
   * - Metric queries → ClickHouse metrics table
   */
  private async executeRuleQuery(
    rule: AlertRule,
    dynamicLabels: Record<string, string> = {},
  ): Promise<Record<string, number>> {
    const queryLanguage = rule.getQueryLanguage();
    const queryString = rule.getQueryString();
    const conditions = rule.getConditions();

    // Build values map from rule conditions
    const values: Record<string, number> = {};

    // Default source context for EVERY rule family: without a label the
    // Operations event feed renders 'Alert fired on unknown'. The rule name
    // is the only always-available context (uptime rules refine it further
    // with the monitor label below).
    dynamicLabels["source"] = rule.getName();

    if (queryLanguage === "tfql" && queryString) {
      // TFQL: Execute log count query against ClickHouse. `null` means the query
      // ERRORED (not a genuine zero) → leave the metric ABSENT so a `<`/`<=`/`==`
      // comparator cannot FALSE-FIRE on a failed query (AlertCondition.evaluate
      // returns false for absent values). A real count of 0 is still applied, so
      // dead-service "< X" rules can still fire on genuine silence.
      const logCount = await this.executeTfqlQuery(queryString, rule);
      if (logCount !== null) {
        for (const condition of conditions) {
          values[condition.metric] = logCount;
        }
      }
    } else if (queryLanguage === "promql" && queryString) {
      // PromQL-style queries executed against ClickHouse metrics (TFO-Agents).
      // `null` means no data in the window OR a query error → leave the metric
      // ABSENT (never fabricate 0) so the rule cannot fire on synthetic signal,
      // matching the condition-metric path (queryLatestMetricValue).
      const metricValue = await this.executePromqlQuery(queryString, rule);
      if (metricValue !== null) {
        for (const condition of conditions) {
          values[condition.metric] = metricValue;
        }
      }
    } else if (
      queryLanguage === "condition" &&
      rule.getQueryTarget() === "uptime"
    ) {
      // Uptime condition rules (e.g., ssl_days_remaining < 30):
      // Query real ClickHouse data per monitor and evaluate each one separately.
      // Returns one value per monitor that violates the condition.
      await this.executeUptimeConditionQuery(rule, values, dynamicLabels);
    } else {
      // Default: condition-based rules. Source each condition's metric from
      // REAL ClickHouse data (never fabricate — the old generateSampleMetricValue
      // path produced RANDOM values that crossed thresholds every minute and
      // spawned phantom alert instances + snapshot SVGs with zero real signal).
      // If a condition's metric has no data in the window, it is left ABSENT so
      // rule.evaluate() cannot fire on it — preserving the "no synthetic firing"
      // guarantee while still letting rules trigger on genuine metric data.
      let sourced = 0;
      for (const condition of conditions) {
        const value = await this.queryLatestMetricValue(rule, condition.metric);
        if (value !== null) {
          values[condition.metric] = value;
          sourced++;
        }
      }
      if (sourced === 0) {
        this.logger.debug(
          `[SKIPPED] Rule "${rule.getName()}" — no real metric data for its ` +
            `conditions (language=${queryLanguage || "none"}, target=${rule.getQueryTarget() || "none"}); ` +
            `rule cannot fire on synthetic data.`,
        );
      } else {
        this.logger.debug(
          `[REAL] Rule "${rule.getName()}" sourced ${sourced}/${conditions.length} ` +
            `condition metric(s) from ClickHouse.`,
        );
      }
    }

    return values;
  }

  /**
   * Execute a TFQL query to count matching log entries.
   * Queries ClickHouse for logs within the rule's time window.
   */
  private async executeTfqlQuery(
    queryString: string,
    rule: AlertRule,
  ): Promise<number | null> {
    try {
      // Execute TFQL query as log count against ClickHouse
      // Parse time window from rule (default: last 5 minutes)
      const timeWindow = rule.getTimeWindow() || 5;
      const endTime = new Date();
      const startTime = new Date(endTime.getTime() - timeWindow * 60 * 1000);

      // Honor the rule's TFQL filter — extract the structured predicates the
      // queryLogs() helper understands so the count reflects what the rule
      // actually matches, NOT the org's entire log volume. Without this, a logs
      // rule counts every log in the window and its threshold never means what
      // the author intended (it over-fires / never matches the real subset).
      const filters = this.parseTfqlFilters(queryString);
      // Use a SQL count() (not a LIMITed row fetch) so the count is not capped —
      // a logs.length on queryLogs({ limit }) saturates and a threshold above the
      // limit could never be exceeded.
      const count = await this.clickhouseService.countLogs({
        startTime,
        endTime,
        organization_id: rule.getOrganizationId(),
        ...(filters.service_name
          ? { service_name: filters.service_name }
          : {}),
        ...(filters.severity ? { severity: filters.severity } : {}),
        ...(filters.trace_id ? { trace_id: filters.trace_id } : {}),
      });

      this.logger.debug(
        `TFQL query for rule "${rule.getName()}" returned ${count} logs ` +
          `(filters: ${JSON.stringify(filters)})`,
      );

      return count;
    } catch (error) {
      this.logger.error(
        `Failed to execute TFQL query for rule "${rule.getName()}": ${error.message}`,
      );
      return null; // errored query → no-data, never a fabricated 0 that could false-fire
    }
  }

  /**
   * Extract the structured predicates that clickhouseService.queryLogs() supports
   * (service_name / severity / trace_id) from a TFQL string such as
   * `service_name="api" severity="error"` or `FETCH logs WHERE service = 'api'`.
   * Predicates queryLogs cannot yet express are ignored for now (full TFQL
   * execution is a later wave) — so an unrecognized query safely degrades to the
   * previous behaviour (time-window count) rather than crashing.
   */
  private parseTfqlFilters(query: string): {
    service_name?: string;
    severity?: string;
    trace_id?: string;
  } {
    const out: {
      service_name?: string;
      severity?: string;
      trace_id?: string;
    } = {};
    if (!query) return out;
    const grab = (key: string): string | undefined => {
      const m = query.match(
        new RegExp(`\\b${key}\\s*[:=]{1,2}\\s*['"]?([\\w.\\-]+)['"]?`, "i"),
      );
      return m?.[1];
    };
    out.service_name = grab("service_name") ?? grab("service");
    out.severity =
      grab("severity_text") ?? grab("severity") ?? grab("level");
    out.trace_id = grab("trace_id");
    return out;
  }

  /**
   * Execute a PromQL-style query against ClickHouse metrics (via TFO-Agents).
   * Note: TFO-Agents replaces Prometheus for metric storage and querying.
   */
  private async executePromqlQuery(
    queryString: string,
    rule: AlertRule,
  ): Promise<number | null> {
    try {
      // Execute metric query against ClickHouse
      // Parse time window from rule (default: last 5 minutes)
      const timeWindow = rule.getTimeWindow() || 5;
      const endTime = new Date();
      const startTime = new Date(endTime.getTime() - timeWindow * 60 * 1000);

      // Extract metric name from query string (simplified parsing)
      // For production, implement proper PromQL parser
      const metricNameMatch = queryString.match(/^([a-zA-Z_][a-zA-Z0-9_:]*)/);
      const metricName = metricNameMatch ? metricNameMatch[1] : undefined;

      // Query metrics within time window
      const metrics = await this.clickhouseService.queryMetrics({
        startTime,
        endTime,
        metric_name: metricName,
        organization_id: rule.getOrganizationId(),
        limit: 1000,
      });

      // Return latest value or average. No data in the window → `null` (absent),
      // never a fabricated 0 that could false-fire a `<`/`<=`/`==` rule.
      if (metrics.length === 0) {
        return null;
      }

      // Use the latest metric value
      const latestMetric = metrics[metrics.length - 1];
      const value = latestMetric.value;

      this.logger.debug(
        `PromQL-style query for rule "${rule.getName()}" returned value: ${value}`,
      );

      return value;
    } catch (error) {
      this.logger.error(
        `Failed to execute PromQL query for rule "${rule.getName()}": ${error.message}`,
      );
      return null; // errored query → no-data, never a fabricated 0 that could false-fire
    }
  }

  /**
   * Query the latest REAL value of a metric from ClickHouse for a rule's
   * condition, over the rule's time window (default 5m). Returns `null` when no
   * data exists (or on query failure) so callers can SKIP the condition instead
   * of fabricating a value — the alert never fires on synthetic signal.
   */
  private async queryLatestMetricValue(
    rule: AlertRule,
    metricName: string,
  ): Promise<number | null> {
    if (!metricName) return null;
    try {
      const timeWindow = rule.getTimeWindow() || 5;
      const endTime = new Date();
      const startTime = new Date(endTime.getTime() - timeWindow * 60 * 1000);

      const metrics = await this.clickhouseService.queryMetrics({
        startTime,
        endTime,
        metric_name: metricName,
        organization_id: rule.getOrganizationId(),
        limit: 1000,
      });

      if (!metrics || metrics.length === 0) return null;

      // queryMetrics returns rows ordered ascending by time — latest wins
      // (mirrors executePromqlQuery).
      const value = metrics[metrics.length - 1].value;
      this.logger.debug(
        `Condition metric "${metricName}" for rule "${rule.getName()}" = ${value}`,
      );
      return value;
    } catch (error) {
      this.logger.error(
        `Failed to query metric "${metricName}" for rule "${rule.getName()}": ${
          error instanceof Error ? error.message : "unknown"
        }`,
      );
      return null; // treat failure as no-data — never fabricate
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
   * Execute uptime condition rules by querying ClickHouse uptime_checks.
   * For each monitor with SSL data below threshold, injects the monitor
   * as a label and the actual SSL days as the metric value.
   *
   * Populates `values` with the WORST (minimum) ssl_days_remaining across
   * all monitors for the first failing condition — the caller evaluates
   * shouldTrigger from this. Per-monitor instances are handled separately
   * by the multi-series trigger path.
   */
  private async executeUptimeConditionQuery(
    rule: AlertRule,
    values: Record<string, number>,
    dynamicLabels: Record<string, string> = {},
  ): Promise<void> {
    const uptimeChecksTable = this.clickhouseService.qualifyTable("uptime_checks");
    const orgId = rule.getOrganizationId();
    const conditions = rule.getConditions();

    for (const condition of conditions) {
      if (condition.metric === "ssl_days_remaining") {
        try {
          const client = this.clickhouseService.getClient();
          // Get latest min ssl_days_remaining per monitor (last 25h, ssl checks only)
          // Also fetch monitor_name so it can be used in annotation templates.
          const result = await client.query({
            query: `
              SELECT
                monitor_id,
                any(monitor_name) AS monitor_name,
                min(ssl_days_remaining) AS min_ssl_days
              FROM ${uptimeChecksTable}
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
            // Use the worst (minimum) value across all monitors for condition evaluation
            const worstRow = rows[0];
            const minVal = Number(worstRow.min_ssl_days);
            values[condition.metric] = minVal;
            // Populate dynamic labels so {{ $labels.monitor }} resolves correctly
            dynamicLabels["monitor"] = worstRow.monitor_name || worstRow.monitor_id;
            dynamicLabels["monitor_id"] = worstRow.monitor_id;
            this.logger.debug(
              `Uptime SSL condition for rule "${rule.getName()}": ` +
                `min_ssl_days=${minVal} on monitor "${dynamicLabels["monitor"]}"`,
            );
          } else {
            // No uptime SSL data — default to a safe high value so rule doesn't trigger
            values[condition.metric] = 999;
          }
        } catch (err: any) {
          this.logger.error(
            `Failed to query uptime SSL data for rule "${rule.getName()}": ${err.message}`,
          );
          values[condition.metric] = 999;
        }
      } else {
        // Other uptime metrics — no synthetic data. Skip so the rule cannot
        // fire on made-up values (same policy as the condition fallback).
        this.logger.debug(
          `[SKIPPED] Uptime metric "${condition.metric}" for rule "${rule.getName()}" has no real query implementation — no value evaluated.`,
        );
      }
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
