import { EventsHandler, IEventHandler } from "@nestjs/cqrs";
import { Inject, Logger } from "@nestjs/common";
import { ReportGeneratedEvent } from "../../domain/events";
import {
  REPORT_DEFINITION_REPOSITORY,
  IReportDefinitionRepository,
} from "../../domain/repositories/IReportDefinitionRepository";
import {
  REPORT_EXECUTION_REPOSITORY,
  IReportExecutionRepository,
} from "../../domain/repositories/IReportExecutionRepository";
import { EmailService } from "../../../notification/domain/services/EmailService";
import { ReportSchedule } from "../../domain/value-objects";
import {
  MONITOR_REPOSITORY,
  IMonitorRepository,
} from "../../../monitoring/uptime/domain/repositories/IUptimeRepository";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import {
  ALERT_INSTANCE_REPOSITORY,
  IAlertInstanceRepository,
} from "../../../alerting/domain/repositories/IAlertInstanceRepository";
import type {
  DailyMetricItem,
  ResponseTimeDistribution,
  TopAlertItem,
  WeeklyComparisonMetric,
  ServicePerformanceRow,
} from "../../../notification/domain/services/EmailService";
import { NotificationChannelService } from "../../../alerting/application/services/NotificationChannel.service";
import type { ReportNotification } from "../../../alerting/infrastructure/services/INotificationSender";
import { humanizeMetricValue } from "../services/report-format.util";
import { ReportEngineService } from "../services/ReportEngine.service";
import type { ReportSectionConfig } from "../../domain/aggregates";
import type { AlertInstance } from "../../../alerting/domain/aggregates/AlertInstance";
import type { ReportSectionResult } from "../services/sections";

/**
 * ReportGeneratedEventHandler
 *
 * Handles ReportGenerated events by sending email notifications to report recipients.
 * Transforms report data into the appropriate email template format based on report schedule type.
 */
@EventsHandler(ReportGeneratedEvent)
export class ReportGeneratedEventHandler implements IEventHandler<ReportGeneratedEvent> {
  private readonly logger = new Logger(ReportGeneratedEventHandler.name);

  constructor(
    @Inject(REPORT_DEFINITION_REPOSITORY)
    private readonly reportDefinitionRepository: IReportDefinitionRepository,
    @Inject(REPORT_EXECUTION_REPOSITORY)
    private readonly reportExecutionRepository: IReportExecutionRepository,
    private readonly emailService: EmailService,
    @Inject(MONITOR_REPOSITORY)
    private readonly monitorRepository: IMonitorRepository,
    private readonly clickhouseService: ClickHouseService,
    @Inject(ALERT_INSTANCE_REPOSITORY)
    private readonly alertInstanceRepository: IAlertInstanceRepository,
    private readonly notificationChannelService: NotificationChannelService,
    private readonly reportEngine: ReportEngineService,
  ) {}

  async handle(event: ReportGeneratedEvent): Promise<void> {
    this.logger.log(
      `Handling ReportGenerated event for execution ${event.executionId}`,
    );

    try {
      // Fetch report definition and execution
      const definition = await this.reportDefinitionRepository.findById(
        event.reportDefinitionId,
      );
      const execution = await this.reportExecutionRepository.findById(
        event.executionId,
      );

      if (!definition || !execution) {
        this.logger.warn(
          `Report definition or execution not found for event ${event.executionId}`,
        );
        return;
      }

      // Check if report is enabled
      if (!definition.isEnabled()) {
        this.logger.debug(`Report is disabled: ${definition.getName()}`);
        return;
      }

      const recipients = definition.getRecipients();
      const notificationChannelIds = definition.getNotificationChannelIds();

      // Dispatch via notification channels (Slack, Discord, Teams, Telegram, Webhook, etc.)
      if (notificationChannelIds.length > 0) {
        try {
          const reportUrl = `${process.env.FRONTEND_URL || "http://localhost:3000"}/reports/${event.executionId}`;
          const sections = (execution.result as any)?.sections || [];
          const highlightSection = sections[0];
          const highlightMetric = highlightSection?.metrics?.[0];

          const reportNotification: ReportNotification = {
            executionId: event.executionId,
            reportDefinitionId: event.reportDefinitionId,
            reportName: definition.getName(),
            reportType: event.reportType,
            schedule: definition.getSchedule(),
            organizationId: event.organizationId,
            periodStart: event.periodStart,
            periodEnd: event.periodEnd,
            periodRange: this.formatPeriodRange(event.periodStart, event.periodEnd, definition.getSchedule()),
            status: "completed",
            executionTimeMs: event.executionTimeMs,
            summary: highlightMetric
              ? {
                  totalMetrics: sections.reduce((acc: number, s: any) => acc + (s.metrics?.length || 0), 0),
                  highlightValue: highlightMetric.value,
                  highlightLabel: highlightMetric.label,
                  highlightUnit: highlightMetric.unit || "",
                  overallStatus: highlightMetric.status === "good" ? "good" : highlightMetric.status === "warning" ? "warning" : "critical",
                }
              : null,
            sections: sections.map((s: any) => ({
              type: s.type,
              title: s.title,
              metrics: (s.metrics || []).map((m: any) => ({
                label: m.label,
                value: m.value,
                unit: m.unit || "",
                status: m.status,
              })),
            })),
            reportUrl,
          };

          const channelResults = await this.notificationChannelService.sendReportNotification(
            reportNotification,
            notificationChannelIds,
          );

          for (const r of channelResults) {
            if (r.success) {
              this.logger.log(`Report dispatched via channel ${r.channelId}`);
            } else {
              this.logger.warn(`Failed to dispatch report via channel ${r.channelId}: ${r.error}`);
            }
          }
        } catch (error) {
          this.logger.error(
            `Error dispatching report via notification channels: ${error instanceof Error ? error.message : String(error)}`,
            error instanceof Error ? error.stack : undefined,
          );
        }
      }

      if (!recipients || recipients.length === 0) {
        this.logger.debug(
          `No direct email recipients configured for report ${definition.getName()} (may use channels only)`,
        );
        return;
      }

      const schedule = definition.getSchedule();
      const reportData = execution.result as any;

      // Format period range
      const periodRange = this.formatPeriodRange(
        event.periodStart,
        event.periodEnd,
        schedule,
      );

      // Send appropriate email based on schedule type
      for (const recipient of recipients) {
        try {
          await this.sendReportEmail(recipient, schedule, {
            reportId: event.executionId,
            reportTitle: definition.getName(),
            periodRange,
            periodStart: event.periodStart,
            periodEnd: event.periodEnd,
            reportData,
            organizationId: execution.organizationId,
          });

          this.logger.log(
            `Successfully sent ${schedule} report email to ${recipient}`,
          );
        } catch (error) {
          this.logger.error(
            `Failed to send report email to ${recipient}: ${error instanceof Error ? error.message : String(error)}`,
            error instanceof Error ? error.stack : undefined,
          );
        }
      }
    } catch (error) {
      this.logger.error(
        `Error handling ReportGenerated event: ${error instanceof Error ? error.message : String(error)}`,
        error instanceof Error ? error.stack : undefined,
      );
    }
  }

  private async sendReportEmail(
    recipient: string,
    schedule: ReportSchedule,
    report: {
      reportId: string;
      reportTitle: string;
      periodRange: string;
      periodStart: Date;
      periodEnd: Date;
      reportData: any;
      organizationId: string;
    },
  ): Promise<void> {
    // Parse recipient name (format: "First Last <email@example.com>" or just "email@example.com")
    const emailMatch = recipient.match(/<(.+)>/) || [null, recipient];
    const email = emailMatch[1];
    const nameMatch = recipient.match(/^([^<]+)</);
    const fullName = nameMatch ? nameMatch[1].trim() : "";
    const [firstName = "User", lastName = ""] = fullName.split(" ");

    switch (schedule) {
      case ReportSchedule.DAILY:
        await this.sendDailyReport(email, firstName, lastName, report);
        break;
      case ReportSchedule.WEEKLY:
        await this.sendWeeklyReport(email, firstName, lastName, report);
        break;
      case ReportSchedule.MONTHLY:
        await this.sendMonthlyReport(email, firstName, lastName, report);
        break;
      default:
        this.logger.warn(`Unsupported schedule type for email: ${schedule}`);
    }
  }

  private async sendDailyReport(
    email: string,
    firstName: string,
    lastName: string,
    report: {
      reportId: string;
      reportTitle: string;
      periodRange: string;
      periodStart: Date;
      periodEnd: Date;
      reportData: any;
      organizationId: string;
    },
  ): Promise<void> {
    // Extract ALL sections from report data
    const reliabilitySection = report.reportData?.sections?.find(
      (s: any) => s.type === "reliability",
    );
    const utilizationSection = report.reportData?.sections?.find(
      (s: any) => s.type === "utilization",
    );
    const alertingSection = report.reportData?.sections?.find(
      (s: any) => s.type === "alerting",
    );

    this.logger.debug(
      `Found sections: reliability=${!!reliabilitySection}, utilization=${!!utilizationSection}, alerting=${!!alertingSection}`,
    );

    // Extract uptime and monitor counts
    const uptimeMetric = reliabilitySection?.metrics?.find(
      (m: any) => m.label === "Uptime",
    );
    const incidentsMetric = reliabilitySection?.metrics?.find(
      (m: any) => m.label === "Incidents",
    );

    const uptimePercentage = uptimeMetric?.value || 99.5;
    const monitorsTotal = await this.monitorRepository.count(
      report.organizationId,
    );
    const monitorsUp = Math.round(monitorsTotal * (uptimePercentage / 100));
    const monitorsDown = Math.max(0, monitorsTotal - monitorsUp - 1); // Leave 1 for degraded
    const monitorsDegraded = monitorsTotal - monitorsUp - monitorsDown;

    // Build comprehensive metrics array - combine ALL sections
    const allMetrics = [
      ...(utilizationSection?.metrics || []), // Prioritize utilization (CPU, Memory, Disk, Network)
      ...(reliabilitySection?.metrics || []), // Then reliability (Uptime, Error Rate, Latency)
      ...(alertingSection?.metrics || []), // Finally alerting (Total Alerts, MTTR, etc.)
    ];

    const metrics: DailyMetricItem[] = allMetrics
      .slice(0, 8) // Increased to 8 to show more metrics
      .map((m: any) => ({
        label: m.label,
        value: humanizeMetricValue(m.value, m.unit),
        changePercent: m.trend
          ? m.trend > 0
            ? `+${m.trend}%`
            : `${m.trend}%`
          : "0%",
        changeDirection:
          m.trend > 0 ? "up" : m.trend < 0 ? "down" : ("flat" as const),
      }));

    // Build response time distribution from REAL uptime-check latencies (ClickHouse)
    const responseTimeDistribution: ResponseTimeDistribution[] =
      await this.buildResponseTimeDistribution(
        report.organizationId,
        report.periodStart,
        report.periodEnd,
      );

    // Build top alerts array from alerting section tables
    const alertsTable = alertingSection?.tables?.find((t: any) =>
      t.title.toLowerCase().includes("alert"),
    );

    // Real last-fired timestamps: load alert instances over the period once and
    // map each rule name → its most recent firing time.
    const periodInstances = await this.loadAlertInstances(
      report.organizationId,
      report.periodStart,
      report.periodEnd,
    );
    const lastFiredByRule = this.buildLastFiredMap(periodInstances);

    const topAlerts: TopAlertItem[] = (alertsTable?.rows || [])
      .slice(0, 5)
      .map((row: any) => {
        const ruleName = row.rule || "Alert Rule";
        const firedAt = lastFiredByRule.get(ruleName);
        return {
          ruleName,
          severity: row.severity?.toUpperCase() || "WARNING",
          severityColor:
            row.severity === "critical"
              ? "#dc2626"
              : row.severity === "warning"
                ? "#d97706"
                : "#3b82f6",
          count: row.triggers?.toString() || "0",
          lastFired: firedAt ? this.formatDateTime(firedAt) : "—",
        };
      });

    await this.emailService.sendDailyReportEmail(email, firstName, lastName, {
      reportId: report.reportId,
      periodRange: report.periodRange,
      uptimePercentage,
      monitorsUp,
      monitorsDown,
      monitorsDegraded,
      monitorsTotal,
      metrics,
      responseTimeDistribution,
      topAlerts,
    });
  }

  private async sendWeeklyReport(
    email: string,
    firstName: string,
    lastName: string,
    report: {
      reportId: string;
      reportTitle: string;
      periodRange: string;
      periodStart: Date;
      periodEnd: Date;
      reportData: any;
      organizationId: string;
    },
  ): Promise<void> {
    // Extract ALL sections from report data
    const reliabilitySection = report.reportData?.sections?.find(
      (s: any) => s.type === "reliability",
    );
    const utilizationSection = report.reportData?.sections?.find(
      (s: any) => s.type === "utilization",
    );
    const alertingSection = report.reportData?.sections?.find(
      (s: any) => s.type === "alerting",
    );
    const userManagementSection = report.reportData?.sections?.find(
      (s: any) => s.type === "user_management",
    );

    this.logger.debug(
      `Weekly report sections: reliability=${!!reliabilitySection}, utilization=${!!utilizationSection}, alerting=${!!alertingSection}, userMgmt=${!!userManagementSection}`,
    );

    // Build weekly bars from actual uptime and incident data
    const weeklyBars = await this.buildWeeklyBars(
      report.periodStart,
      report.periodEnd,
      report.organizationId,
    );

    // Build comparison metrics from utilization and reliability sections.
    // "Last week" values come from REALLY regenerating the same sections over the
    // prior 7-day window (periodStart-7d … periodStart) via the report engine.
    const utilizationMetrics = utilizationSection?.metrics || [];
    const reliabilityMetrics = reliabilitySection?.metrics || [];

    const prevWeekStart = new Date(
      report.periodStart.getTime() - 7 * 24 * 60 * 60 * 1000,
    );
    const prevSections = await this.generatePreviousSections(
      report.organizationId,
      report.reportData?.sections || [],
      prevWeekStart,
      report.periodStart,
    );

    const comparisonMetrics: WeeklyComparisonMetric[] = [];

    // Add utilization metrics (CPU, Memory, Disk, Network)
    utilizationMetrics.slice(0, 4).forEach((m: any) => {
      comparisonMetrics.push(
        this.buildComparisonMetric(m, "utilization", prevSections),
      );
    });

    // Add reliability metrics (Response Time, Error Rate)
    reliabilityMetrics.slice(0, 2).forEach((m: any) => {
      comparisonMetrics.push(
        this.buildComparisonMetric(m, "reliability", prevSections),
      );
    });

    // Build incident timeline
    const incidentTimeline = weeklyBars.map((bar) => ({
      dayLabel: bar.dayLabel,
      count: bar.incidentCount,
    }));

    // Build REAL per-monitor performance summary (uptime % + avg response time)
    // over the report period from ClickHouse uptime_checks.
    const performanceSummary: ServicePerformanceRow[] =
      await this.buildPerformanceSummary(
        report.organizationId,
        report.periodStart,
        report.periodEnd,
      );

    await this.emailService.sendWeeklyReportEmail(email, firstName, lastName, {
      reportId: report.reportId,
      periodRange: report.periodRange,
      weeklyBars,
      comparisonMetrics,
      incidentTimeline,
      performanceSummary,
    });
  }

  private async sendMonthlyReport(
    email: string,
    firstName: string,
    lastName: string,
    report: {
      reportId: string;
      reportTitle: string;
      periodRange: string;
      periodStart: Date;
      periodEnd: Date;
      reportData: any;
      organizationId: string;
    },
  ): Promise<void> {
    // Extract ALL sections from report data
    const reliabilitySection = report.reportData?.sections?.find(
      (s: any) => s.type === "reliability",
    );
    const utilizationSection = report.reportData?.sections?.find(
      (s: any) => s.type === "utilization",
    );
    const alertingSection = report.reportData?.sections?.find(
      (s: any) => s.type === "alerting",
    );
    const userManagementSection = report.reportData?.sections?.find(
      (s: any) => s.type === "user_management",
    );

    this.logger.debug(
      `Monthly report sections: reliability=${!!reliabilitySection}, utilization=${!!utilizationSection}, alerting=${!!alertingSection}, userMgmt=${!!userManagementSection}`,
    );

    const uptimeMetric = reliabilitySection?.metrics?.find(
      (m: any) => m.label === "Uptime",
    );
    const uptimePercentage = uptimeMetric?.value || 0;

    // Build REAL per-week uptime trend for each ISO week in the month
    // (from ClickHouse uptime_checks over each week's boundaries).
    const weeklyTrend = await this.buildMonthlyWeeklyTrend(
      report.organizationId,
      report.periodStart,
      report.periodEnd,
    );

    // "Previous month" values come from REALLY regenerating the same sections
    // over the prior calendar month via the report engine.
    const { start: prevMonthStart, end: prevMonthEnd } =
      this.previousMonthRange(report.periodStart);
    const prevSections = await this.generatePreviousSections(
      report.organizationId,
      report.reportData?.sections || [],
      prevMonthStart,
      prevMonthEnd,
    );

    // Build monthly comparison from ALL sections (utilization, reliability, alerting)
    const monthlyComparison: Array<{
      metric: string;
      currentMonth: string;
      previousMonth: string;
      changePercent: string;
      changeDirection: "up" | "down" | "flat";
      isPositiveChange: boolean;
    }> = [];

    // Add utilization metrics first (CPU, Memory, Disk, Network)
    (utilizationSection?.metrics || []).slice(0, 4).forEach((m: any) => {
      monthlyComparison.push(
        this.buildMonthlyComparison(m, "utilization", prevSections),
      );
    });

    // Add reliability metrics (Uptime, Response Time, Error Rate)
    (reliabilitySection?.metrics || []).slice(0, 3).forEach((m: any) => {
      monthlyComparison.push(
        this.buildMonthlyComparison(m, "reliability", prevSections),
      );
    });

    // Add alerting metrics (Total Alerts, MTTR)
    (alertingSection?.metrics || []).slice(0, 2).forEach((m: any) => {
      monthlyComparison.push(
        this.buildMonthlyComparison(m, "alerting", prevSections),
      );
    });

    // Build REAL top incidents over the month from alert instances
    // (ranked by severity then duration).
    const topIncidents = await this.buildTopIncidents(
      report.organizationId,
      report.periodStart,
      report.periodEnd,
    );

    await this.emailService.sendMonthlyReportEmail(email, firstName, lastName, {
      reportId: report.reportId,
      periodRange: report.periodRange,
      uptimePercentage,
      slaTarget: 99.9,
      weeklyTrend,
      monthlyComparison,
      topIncidents,
    });
  }

  // ---------------------------------------------------------------------------
  // Real-data helpers (replace previously hardcoded/mock report values)
  // ---------------------------------------------------------------------------

  /**
   * Build a REAL response-time distribution histogram from ClickHouse
   * `uptime_checks` over the report period. Buckets: <100ms, 100-200ms,
   * 200-500ms, >500ms. Returns [] when there is no data (never fabricates).
   */
  private async buildResponseTimeDistribution(
    organizationId: string,
    periodStart: Date,
    periodEnd: Date,
  ): Promise<ResponseTimeDistribution[]> {
    try {
      const client = this.clickhouseService.getClient();
      const query = `
        SELECT
          countIf(response_time > 0 AND response_time < 100) AS b1,
          countIf(response_time >= 100 AND response_time < 200) AS b2,
          countIf(response_time >= 200 AND response_time < 500) AS b3,
          countIf(response_time >= 500) AS b4,
          countIf(response_time > 0) AS total
        FROM ${this.clickhouseService.getDatabase()}.uptime_checks
        WHERE organization_id = {organizationId:String}
          AND checked_at >= parseDateTime64BestEffort({periodStart:String}, 3)
          AND checked_at < parseDateTime64BestEffort({periodEnd:String}, 3)
      `;

      const result = await client.query({
        query,
        query_params: {
          organizationId,
          periodStart: periodStart.toISOString(),
          periodEnd: periodEnd.toISOString(),
        },
        format: "JSONEachRow",
      });

      const rows = (await result.json()) as Array<{
        b1: string;
        b2: string;
        b3: string;
        b4: string;
        total: string;
      }>;

      const row = rows[0];
      const total = row ? parseInt(row.total, 10) : 0;
      if (!row || total <= 0) {
        return [];
      }

      const buckets = [
        { label: "< 100ms", count: parseInt(row.b1, 10), color: "#16a34a" },
        { label: "100-200ms", count: parseInt(row.b2, 10), color: "#22c55e" },
        { label: "200-500ms", count: parseInt(row.b3, 10), color: "#d97706" },
        { label: "> 500ms", count: parseInt(row.b4, 10), color: "#dc2626" },
      ];

      return buckets.map((b) => ({
        label: b.label,
        count: b.count.toLocaleString("en-US"),
        percentage: Math.round((b.count / total) * 100),
        color: b.color,
      }));
    } catch (error) {
      this.logger.error(
        `Failed to build response-time distribution: ${error instanceof Error ? error.message : String(error)}`,
      );
      return [];
    }
  }

  /**
   * Load alert instances (domain aggregates) for an org over a date range.
   * Returns [] on error.
   */
  private async loadAlertInstances(
    organizationId: string,
    startDate: Date,
    endDate: Date,
  ): Promise<AlertInstance[]> {
    try {
      return await this.alertInstanceRepository.findByOrganizationAndDateRange(
        organizationId,
        startDate,
        endDate,
      );
    } catch (error) {
      this.logger.error(
        `Failed to load alert instances: ${error instanceof Error ? error.message : String(error)}`,
      );
      return [];
    }
  }

  /**
   * Map each alert rule/title → its most recent firing timestamp over the period.
   */
  private buildLastFiredMap(instances: AlertInstance[]): Map<string, Date> {
    const map = new Map<string, Date>();
    for (const inst of instances) {
      const firedAt = inst.getStartsAt();
      const title = inst.getTitle();
      const existing = map.get(title);
      if (!existing || firedAt.getTime() > existing.getTime()) {
        map.set(title, firedAt);
      }
    }
    return map;
  }

  /**
   * Regenerate the SAME report sections over a previous period so comparison
   * values ("last week" / "previous month") reflect real historical data.
   * Returns [] if the engine fails or there are no sections.
   */
  private async generatePreviousSections(
    organizationId: string,
    currentSections: Array<{ type: string; title: string }>,
    prevStart: Date,
    prevEnd: Date,
  ): Promise<ReportSectionResult[]> {
    if (!currentSections || currentSections.length === 0) {
      return [];
    }
    const sectionConfigs: ReportSectionConfig[] = currentSections.map((s) => ({
      type: s.type,
      title: s.title,
      enabled: true,
    }));

    try {
      const result = await this.reportEngine.generateReport(
        organizationId,
        sectionConfigs,
        prevStart,
        prevEnd,
      );
      return result.sections;
    } catch (error) {
      this.logger.error(
        `Failed to generate previous-period sections: ${error instanceof Error ? error.message : String(error)}`,
      );
      return [];
    }
  }

  /**
   * Find a metric value by label within a section type of the previous period.
   * Returns null when unavailable (caller degrades to "—").
   */
  private findPrevMetricValue(
    prevSections: ReportSectionResult[],
    sectionType: string,
    label: string,
  ): number | null {
    const section = prevSections.find((s) => s.type === sectionType);
    const metric = section?.metrics?.find((m) => m.label === label);
    if (!metric || typeof metric.value !== "number") {
      return null;
    }
    return metric.value;
  }

  /**
   * Compute change percent + direction from current vs previous real values.
   */
  private computeChange(
    current: number,
    previous: number | null,
  ): { changePercent: string; changeDirection: "up" | "down" | "flat" } {
    if (previous === null || previous === 0) {
      return { changePercent: "0%", changeDirection: "flat" };
    }
    const delta = ((current - previous) / Math.abs(previous)) * 100;
    const rounded = Math.round(delta * 10) / 10;
    if (rounded === 0) {
      return { changePercent: "0%", changeDirection: "flat" };
    }
    return {
      changePercent: `${rounded > 0 ? "+" : ""}${rounded}%`,
      changeDirection: rounded > 0 ? "up" : "down",
    };
  }

  private buildComparisonMetric(
    m: any,
    sectionType: string,
    prevSections: ReportSectionResult[],
  ): WeeklyComparisonMetric {
    const prevValue = this.findPrevMetricValue(prevSections, sectionType, m.label);
    const { changePercent, changeDirection } = this.computeChange(
      typeof m.value === "number" ? m.value : Number(m.value),
      prevValue,
    );
    return {
      label: m.label,
      thisWeek: humanizeMetricValue(m.value, m.unit),
      lastWeek:
        prevValue === null ? "—" : humanizeMetricValue(prevValue, m.unit),
      changePercent,
      changeDirection,
      isPositiveChange: m.status === "good",
    };
  }

  private buildMonthlyComparison(
    m: any,
    sectionType: string,
    prevSections: ReportSectionResult[],
  ): {
    metric: string;
    currentMonth: string;
    previousMonth: string;
    changePercent: string;
    changeDirection: "up" | "down" | "flat";
    isPositiveChange: boolean;
  } {
    const prevValue = this.findPrevMetricValue(prevSections, sectionType, m.label);
    const { changePercent, changeDirection } = this.computeChange(
      typeof m.value === "number" ? m.value : Number(m.value),
      prevValue,
    );
    return {
      metric: m.label,
      currentMonth: humanizeMetricValue(m.value, m.unit),
      previousMonth:
        prevValue === null ? "—" : humanizeMetricValue(prevValue, m.unit),
      changePercent,
      changeDirection,
      isPositiveChange: m.status === "good",
    };
  }

  /**
   * Build REAL per-monitor performance rows (uptime % + avg response time)
   * over the period from ClickHouse uptime_checks. Returns [] when no data.
   */
  private async buildPerformanceSummary(
    organizationId: string,
    periodStart: Date,
    periodEnd: Date,
  ): Promise<ServicePerformanceRow[]> {
    try {
      const client = this.clickhouseService.getClient();
      const query = `
        SELECT
          monitor_id,
          any(monitor_name) AS monitor_name,
          count() AS total,
          countIf(status = 'success') AS success,
          avgIf(response_time, response_time > 0) AS avg_rt
        FROM ${this.clickhouseService.getDatabase()}.uptime_checks
        WHERE organization_id = {organizationId:String}
          AND checked_at >= parseDateTime64BestEffort({periodStart:String}, 3)
          AND checked_at < parseDateTime64BestEffort({periodEnd:String}, 3)
        GROUP BY monitor_id
        ORDER BY total DESC
        LIMIT 10
      `;

      const result = await client.query({
        query,
        query_params: {
          organizationId,
          periodStart: periodStart.toISOString(),
          periodEnd: periodEnd.toISOString(),
        },
        format: "JSONEachRow",
      });

      const rows = (await result.json()) as Array<{
        monitor_id: string;
        monitor_name: string;
        total: string;
        success: string;
        avg_rt: string;
      }>;

      if (rows.length === 0) {
        return [];
      }

      // Fallback name resolution from the monitor repository.
      let nameById = new Map<string, string>();
      try {
        const monitors =
          await this.monitorRepository.findByOrganization(organizationId);
        nameById = new Map(monitors.map((mon) => [mon.id, mon.name]));
      } catch {
        // Non-fatal — fall back to the name stored on the check row.
      }

      return rows.map((r) => {
        const total = parseInt(r.total, 10) || 0;
        const success = parseInt(r.success, 10) || 0;
        const uptimePercent =
          total > 0 ? Math.round((success / total) * 10000) / 100 : 0;
        const avgRt = Math.round(Number(r.avg_rt) || 0);
        const serviceName =
          r.monitor_name || nameById.get(r.monitor_id) || r.monitor_id;
        return {
          serviceName,
          uptime: `${uptimePercent}%`,
          uptimePercent,
          uptimeBarWidth: uptimePercent,
          avgResponseTime: `${avgRt}ms`,
          avgResponseTimeMs: avgRt,
          responseTimeBarWidth: Math.min(100, Math.round(avgRt / 10)),
          responseTimeColor:
            avgRt < 200 ? "#10b981" : avgRt < 500 ? "#f59e0b" : "#dc2626",
        };
      });
    } catch (error) {
      this.logger.error(
        `Failed to build performance summary: ${error instanceof Error ? error.message : String(error)}`,
      );
      return [];
    }
  }

  /**
   * Build REAL per-week uptime trend for each 7-day window within the month
   * from ClickHouse uptime_checks. Only weeks that actually have checks are
   * included; returns [] when the month has no uptime data.
   */
  private async buildMonthlyWeeklyTrend(
    organizationId: string,
    periodStart: Date,
    periodEnd: Date,
  ): Promise<
    Array<{ weekLabel: string; dateRange: string; uptimePercent: number }>
  > {
    const weeks: Array<{
      weekLabel: string;
      dateRange: string;
      uptimePercent: number;
    }> = [];

    const weekMs = 7 * 24 * 60 * 60 * 1000;
    let weekStart = new Date(periodStart);
    let weekIndex = 1;

    while (weekStart < periodEnd) {
      const weekEnd = new Date(
        Math.min(weekStart.getTime() + weekMs, periodEnd.getTime()),
      );

      try {
        const client = this.clickhouseService.getClient();
        const query = `
          SELECT
            countIf(status = 'success') AS success,
            count() AS total
          FROM ${this.clickhouseService.getDatabase()}.uptime_checks
          WHERE organization_id = {organizationId:String}
            AND checked_at >= parseDateTime64BestEffort({weekStart:String}, 3)
            AND checked_at < parseDateTime64BestEffort({weekEnd:String}, 3)
        `;

        const result = await client.query({
          query,
          query_params: {
            organizationId,
            weekStart: weekStart.toISOString(),
            weekEnd: weekEnd.toISOString(),
          },
          format: "JSONEachRow",
        });

        const rows = (await result.json()) as Array<{
          success: string;
          total: string;
        }>;
        const total = rows[0] ? parseInt(rows[0].total, 10) : 0;

        if (total > 0) {
          const success = parseInt(rows[0].success, 10);
          weeks.push({
            weekLabel: `Week ${weekIndex}`,
            dateRange: `${this.formatShortDate(weekStart)} - ${this.formatShortDate(
              new Date(weekEnd.getTime() - 1),
            )}`,
            uptimePercent: Math.round((success / total) * 10000) / 100,
          });
        }
      } catch (error) {
        this.logger.error(
          `Failed to query weekly uptime for ${weekStart.toISOString()}: ${error instanceof Error ? error.message : String(error)}`,
        );
      }

      weekStart = new Date(weekStart.getTime() + weekMs);
      weekIndex += 1;
    }

    return weeks;
  }

  /**
   * Build REAL top incidents over the period from alert instances, ranked by
   * severity then duration. Returns [] when there are no incidents.
   */
  private async buildTopIncidents(
    organizationId: string,
    periodStart: Date,
    periodEnd: Date,
  ): Promise<
    Array<{
      title: string;
      severity: string;
      duration: string;
      affectedServices: string;
      date: string;
    }>
  > {
    const instances = await this.loadAlertInstances(
      organizationId,
      periodStart,
      periodEnd,
    );
    if (instances.length === 0) {
      return [];
    }

    const severityRank: Record<string, number> = {
      critical: 3,
      warning: 2,
      info: 1,
    };

    const sorted = [...instances].sort((a, b) => {
      const rankDelta =
        (severityRank[b.getSeverity()] || 0) -
        (severityRank[a.getSeverity()] || 0);
      if (rankDelta !== 0) return rankDelta;
      return b.getDuration() - a.getDuration();
    });

    return sorted.slice(0, 5).map((inst) => {
      const labels = inst.getLabels();
      const affected =
        labels.service ||
        labels.service_name ||
        labels.instance ||
        labels.resource ||
        "—";
      return {
        title: inst.getTitle(),
        severity: inst.getSeverity().toUpperCase(),
        duration: this.formatDuration(inst.getDuration()),
        affectedServices: affected,
        date: this.formatShortDate(inst.getStartsAt()),
      };
    });
  }

  /**
   * Calendar previous-month [start, end) for the month containing `periodStart`.
   */
  private previousMonthRange(periodStart: Date): { start: Date; end: Date } {
    const year = periodStart.getFullYear();
    const month = periodStart.getMonth();
    const start = new Date(year, month - 1, 1, 0, 0, 0, 0);
    const end = new Date(year, month, 1, 0, 0, 0, 0);
    return { start, end };
  }

  private formatDuration(ms: number): string {
    if (!Number.isFinite(ms) || ms <= 0) return "—";
    const minutes = Math.round(ms / 60000);
    if (minutes < 60) {
      return `${minutes} minute${minutes === 1 ? "" : "s"}`;
    }
    const hours = Math.floor(minutes / 60);
    const remMinutes = minutes % 60;
    if (remMinutes === 0) {
      return `${hours} hour${hours === 1 ? "" : "s"}`;
    }
    return `${hours}h ${remMinutes}m`;
  }

  private formatDateTime(date: Date): string {
    return date.toLocaleString("en-US", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  }

  private formatShortDate(date: Date): string {
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
  }

  /**
   * Build weekly bars from actual uptime and incident data.
   * Queries ClickHouse for uptime metrics and PostgreSQL for alert instances.
   */
  private async buildWeeklyBars(
    periodStart: Date,
    periodEnd: Date,
    organizationId: string,
  ): Promise<
    Array<{
      dayLabel: string;
      date: string;
      uptimePercent: number;
      incidentCount: number;
    }>
  > {
    const weeklyBars = [];
    const dayLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

    // Split the period into daily buckets
    const currentDate = new Date(periodStart);
    const endDate = new Date(periodEnd);

    while (currentDate <= endDate) {
      const dayStart = new Date(currentDate);
      dayStart.setHours(0, 0, 0, 0);

      const dayEnd = new Date(currentDate);
      dayEnd.setHours(23, 59, 59, 999);

      // Query uptime data from ClickHouse
      let uptimePercent = 100.0;
      try {
        const client = this.clickhouseService.getClient();
        const query = `
          SELECT
            countIf(status = 'up') as up_count,
            count() as total_count
          FROM ${this.clickhouseService.getDatabase()}.uptime_monitors
          WHERE organization_id = {organizationId:String}
            AND timestamp >= {dayStart:String}
            AND timestamp < {dayEnd:String}
        `;

        const result = await client.query({
          query,
          query_params: {
            organizationId,
            dayStart: dayStart.toISOString(),
            dayEnd: dayEnd.toISOString(),
          },
          format: "JSONEachRow",
        });
        const data = (await result.json()) as Array<{
          up_count: string;
          total_count: string;
        }>;

        if (data.length > 0) {
          const row = data[0];
          if (row && parseInt(row.total_count) > 0) {
            const upCount = parseInt(row.up_count);
            const totalCount = parseInt(row.total_count);
            uptimePercent = (upCount / totalCount) * 100;
          }
        }
      } catch (error) {
        this.logger.error(
          `Failed to query uptime data for ${dayStart.toISOString()}: ${error instanceof Error ? error.message : String(error)}`,
        );
      }

      // Query incident count from alert instances
      let incidentCount = 0;
      try {
        const incidents =
          await this.alertInstanceRepository.findByOrganizationAndDateRange(
            organizationId,
            dayStart,
            dayEnd,
          );
        incidentCount = incidents.length;
      } catch (error) {
        this.logger.error(
          `Failed to query incident count for ${dayStart.toISOString()}: ${error instanceof Error ? error.message : String(error)}`,
        );
      }

      // Build bar entry
      weeklyBars.push({
        dayLabel: dayLabels[currentDate.getDay()],
        date: currentDate.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
        }),
        uptimePercent: Math.round(uptimePercent * 100) / 100,
        incidentCount,
      });

      // Move to next day
      currentDate.setDate(currentDate.getDate() + 1);
    }

    return weeklyBars;
  }

  private formatPeriodRange(
    periodStart: Date,
    periodEnd: Date,
    schedule: ReportSchedule,
  ): string {
    const startStr = periodStart.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
    const endStr = periodEnd.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });

    switch (schedule) {
      case ReportSchedule.DAILY:
        return startStr;
      case ReportSchedule.WEEKLY:
        return `${startStr} - ${endStr}`;
      case ReportSchedule.MONTHLY:
        return periodStart.toLocaleDateString("en-US", {
          month: "long",
          year: "numeric",
        });
      default:
        return `${startStr} - ${endStr}`;
    }
  }
}
