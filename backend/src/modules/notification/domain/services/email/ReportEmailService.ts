import { Injectable } from "@nestjs/common";
import { EmailResult } from "../../../infrastructure/providers/IEmailProvider";
import {
  DailyMetricItem, EmailTemplateType, MonthlyComparisonRow, MonthlyWeekBar, ReportDailyVariables, ReportMonthlyVariables, ReportSummaryVariables, ReportWeeklyVariables, ResponseTimeDistribution, ServicePerformanceRow, TopAlertItem, TopIncidentItem, WeeklyComparisonMetric, WeeklyDayBar, WeeklyIncidentDay,
} from "./email-template.types";
import { EmailRendererService } from "./EmailRendererService";

/**
 * Report feature-module transactional emails.
 * Delegates rendering + delivery to {@link EmailRendererService}.
 */
@Injectable()
export class ReportEmailService {
  constructor(private readonly core: EmailRendererService) {}

  /**
   * Send report summary email (daily/weekly/monthly)
   */
  async sendReportSummaryEmail(
    to: string,
    firstName: string,
    lastName: string,
    report: {
      reportId: string;
      reportTitle: string;
      periodLabel: string;
      periodRange: string;
      uptimePercentage: string;
      incidentCount: number;
      avgResponseTime: string;
      alertCount: number;
      logsIngested: string;
      activeMonitors: number;
      incidentSummary?: string;
    },
  ): Promise<EmailResult> {
    const variables: ReportSummaryVariables = {
      reportTitle: report.reportTitle,
      firstName,
      lastName,
      periodLabel: report.periodLabel,
      periodRange: report.periodRange,
      uptimePercentage: report.uptimePercentage,
      incidentCount: report.incidentCount.toString(),
      avgResponseTime: report.avgResponseTime,
      alertCount: report.alertCount.toString(),
      logsIngested: report.logsIngested,
      activeMonitors: report.activeMonitors.toString(),
      hasIncidents: !!report.incidentSummary,
      incidentSummary: report.incidentSummary,
      reportLink: `${this.core.appUrl}/reports/${report.reportId}`,
    };

    const subject = `[${this.core.appName}] ${report.reportTitle} — ${report.periodRange}`;
    return this.core.sendTemplateEmailWithSubject(
      to,
      subject,
      EmailTemplateType.REPORT_SUMMARY,
      variables,
    );
  }

  /**
   * Send daily observability report email
   */
  async sendDailyReportEmail(
    to: string,
    firstName: string,
    lastName: string,
    report: {
      reportId: string;
      periodRange: string;
      uptimePercentage: number;
      monitorsUp: number;
      monitorsDown: number;
      monitorsDegraded: number;
      monitorsTotal: number;
      metrics: DailyMetricItem[];
      responseTimeDistribution: ResponseTimeDistribution[];
      topAlerts: TopAlertItem[];
    },
  ): Promise<EmailResult> {
    const uptimeColor =
      report.uptimePercentage >= 99
        ? "#16a34a"
        : report.uptimePercentage >= 95
          ? "#d97706"
          : "#dc2626";

    const variables: ReportDailyVariables = {
      reportTitle: "Daily Observability Report",
      firstName,
      lastName,
      periodRange: report.periodRange,
      generatedAt: new Date().toLocaleString("en-US", {
        dateStyle: "medium",
        timeStyle: "short",
      }),
      uptimePercentage: report.uptimePercentage,
      uptimePercentageDisplay: `${report.uptimePercentage.toFixed(2)}%`,
      uptimeStrokeColor: uptimeColor,
      monitorsUp: report.monitorsUp.toString(),
      monitorsDown: report.monitorsDown.toString(),
      monitorsDegraded: report.monitorsDegraded.toString(),
      monitorsTotal: report.monitorsTotal.toString(),
      metrics: report.metrics,
      responseTimeDistribution: report.responseTimeDistribution,
      hasAlerts: report.topAlerts.length > 0,
      topAlerts: report.topAlerts,
      reportLink: `${this.core.appUrl}/reports/${report.reportId}`,
    };

    const subject = `[${this.core.appName}] Daily Report — ${report.periodRange}`;
    return this.core.sendTemplateEmailWithSubject(
      to,
      subject,
      EmailTemplateType.REPORT_DAILY,
      variables,
    );
  }

  /**
   * Send weekly observability report email
   */
  async sendWeeklyReportEmail(
    to: string,
    firstName: string,
    lastName: string,
    report: {
      reportId: string;
      periodRange: string;
      weeklyBars: Array<{
        dayLabel: string;
        date: string;
        uptimePercent: number;
        incidentCount: number;
      }>;
      comparisonMetrics: WeeklyComparisonMetric[];
      incidentTimeline: Array<{ dayLabel: string; count: number }>;
      performanceSummary: Array<{
        serviceName: string;
        uptime: string;
        uptimePercent: number;
        avgResponseTime: string;
        avgResponseTimeMs: number;
      }>;
    },
  ): Promise<EmailResult> {
    const weeklyBars: WeeklyDayBar[] = report.weeklyBars.map((bar) => ({
      ...bar,
      barHeightPx: Math.round(bar.uptimePercent * 0.8),
      barColor:
        bar.uptimePercent >= 99
          ? "#16a34a"
          : bar.uptimePercent >= 95
            ? "#d97706"
            : "#dc2626",
      incidentCount: bar.incidentCount.toString(),
    }));

    const maxIncidents = Math.max(
      ...report.incidentTimeline.map((d) => d.count),
      1,
    );
    const incidentTimeline: WeeklyIncidentDay[] = report.incidentTimeline.map(
      (d) => ({
        ...d,
        barWidthPercent: Math.round((d.count / maxIncidents) * 100),
      }),
    );

    const performanceSummary: ServicePerformanceRow[] =
      report.performanceSummary.map((s) => ({
        serviceName: s.serviceName,
        uptime: s.uptime,
        uptimePercent: s.uptimePercent,
        uptimeBarWidth: Math.round(s.uptimePercent),
        avgResponseTime: s.avgResponseTime,
        avgResponseTimeMs: s.avgResponseTimeMs,
        responseTimeBarWidth: Math.min(
          100,
          Math.round(s.avgResponseTimeMs / 10),
        ),
        responseTimeColor:
          s.avgResponseTimeMs < 200
            ? "#16a34a"
            : s.avgResponseTimeMs < 500
              ? "#d97706"
              : "#dc2626",
      }));

    const variables: ReportWeeklyVariables = {
      reportTitle: "Weekly Observability Report",
      firstName,
      lastName,
      periodRange: report.periodRange,
      generatedAt: new Date().toLocaleString("en-US", {
        dateStyle: "medium",
        timeStyle: "short",
      }),
      weeklyBars,
      comparisonMetrics: report.comparisonMetrics,
      hasIncidents: report.incidentTimeline.some((d) => d.count > 0),
      incidentTimeline,
      performanceSummary,
      reportLink: `${this.core.appUrl}/reports/${report.reportId}`,
    };

    const subject = `[${this.core.appName}] Weekly Report — ${report.periodRange}`;
    return this.core.sendTemplateEmailWithSubject(
      to,
      subject,
      EmailTemplateType.REPORT_WEEKLY,
      variables,
    );
  }

  /**
   * Send monthly executive report email
   */
  async sendMonthlyReportEmail(
    to: string,
    firstName: string,
    lastName: string,
    report: {
      reportId: string;
      periodRange: string;
      uptimePercentage: number;
      slaTarget: number;
      weeklyTrend: Array<{
        weekLabel: string;
        dateRange: string;
        uptimePercent: number;
      }>;
      monthlyComparison: Array<{
        metric: string;
        currentMonth: string;
        previousMonth: string;
        changePercent: string;
        changeDirection: "up" | "down" | "flat";
        isPositiveChange: boolean;
      }>;
      topIncidents: Array<{
        title: string;
        severity: string;
        duration: string;
        affectedServices: string;
        date: string;
      }>;
    },
  ): Promise<EmailResult> {
    const uptimeColor =
      report.uptimePercentage >= 99
        ? "#16a34a"
        : report.uptimePercentage >= 95
          ? "#d97706"
          : "#dc2626";

    const slaCompliant = report.uptimePercentage >= report.slaTarget;
    const maxUptimeInTrend = Math.max(
      ...report.weeklyTrend.map((w) => w.uptimePercent),
      1,
    );

    const weeklyTrend: MonthlyWeekBar[] = report.weeklyTrend.map((w) => ({
      ...w,
      barWidthPercent: Math.round((w.uptimePercent / maxUptimeInTrend) * 100),
      barColor:
        w.uptimePercent >= 99
          ? "#16a34a"
          : w.uptimePercent >= 95
            ? "#d97706"
            : "#dc2626",
    }));

    const monthlyComparison: MonthlyComparisonRow[] =
      report.monthlyComparison.map((m) => ({
        metric: m.metric,
        currentMonth: m.currentMonth,
        previousMonth: m.previousMonth,
        changePercent: m.changePercent,
        changeDirection: m.changeDirection,
        changeColor: m.isPositiveChange ? "#16a34a" : "#dc2626",
      }));

    const topIncidents: TopIncidentItem[] = report.topIncidents.map(
      (inc, idx) => ({
        rank: (idx + 1).toString(),
        title: inc.title,
        severity: inc.severity,
        severityColor:
          inc.severity === "CRITICAL"
            ? "#dc2626"
            : inc.severity === "WARNING"
              ? "#d97706"
              : "#3b82f6",
        duration: inc.duration,
        affectedServices: inc.affectedServices,
        date: inc.date,
      }),
    );

    const variables: ReportMonthlyVariables = {
      reportTitle: "Monthly Executive Report",
      firstName,
      lastName,
      periodRange: report.periodRange,
      generatedAt: new Date().toLocaleString("en-US", {
        dateStyle: "medium",
        timeStyle: "short",
      }),
      uptimePercentage: report.uptimePercentage,
      uptimePercentageDisplay: `${report.uptimePercentage.toFixed(2)}%`,
      uptimeStrokeColor: uptimeColor,
      slaTarget: `${report.slaTarget.toFixed(2)}%`,
      slaActual: `${report.uptimePercentage.toFixed(2)}%`,
      slaCompliant,
      slaBarWidthPercent: Math.min(
        100,
        Math.round((report.uptimePercentage / report.slaTarget) * 100),
      ),
      slaBarColor: slaCompliant ? "#16a34a" : "#dc2626",
      weeklyTrend,
      monthlyComparison,
      hasIncidents: topIncidents.length > 0,
      topIncidents,
      reportLink: `${this.core.appUrl}/reports/${report.reportId}`,
    };

    const subject = `[${this.core.appName}] Monthly Executive Report — ${report.periodRange}`;
    return this.core.sendTemplateEmailWithSubject(
      to,
      subject,
      EmailTemplateType.REPORT_MONTHLY,
      variables,
    );
  }
}
