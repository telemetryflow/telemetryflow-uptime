import { Injectable } from "@nestjs/common";
import { EmailResult } from "../../../infrastructure/providers/IEmailProvider";
import {
  EmailTemplateType, EndpointStatusRow, NeedsAttentionItem, SSLWarningItem, UptimeDownVariables, UptimeReportVariables, UptimeUpVariables,
} from "./email-template.types";
import { EmailRendererService } from "./EmailRendererService";

/**
 * Uptime feature-module transactional emails.
 * Delegates rendering + delivery to {@link EmailRendererService}.
 */
@Injectable()
export class UptimeEmailService {
  constructor(private readonly core: EmailRendererService) {}

  /**
   * Send uptime monitor DOWN notification
   */
  async sendUptimeDownEmail(
    to: string | string[],
    monitor: {
      monitorId: string;
      monitorName: string;
      monitorUrl: string;
      statusCode: number;
      responseTime: number;
      region: string;
      downSince: Date;
      errorMessage?: string;
    },
  ): Promise<EmailResult> {
    const variables: UptimeDownVariables = {
      monitorName: monitor.monitorName,
      monitorUrl: monitor.monitorUrl,
      statusCode: monitor.statusCode.toString(),
      responseTime: `${monitor.responseTime}ms`,
      region: monitor.region,
      downSince: monitor.downSince.toLocaleString("en-US", {
        dateStyle: "medium",
        timeStyle: "short",
      }),
      errorMessage: monitor.errorMessage,
      monitorLink: `${this.core.appUrl}/uptime/${monitor.monitorId}`,
    };

    const subject = `[${this.core.appName}] DOWN: ${monitor.monitorName}`;
    return this.core.sendToRecipients(
      to,
      subject,
      EmailTemplateType.UPTIME_DOWN,
      variables,
    );
  }

  /**
   * Send uptime monitor UP (recovered) notification
   */
  async sendUptimeUpEmail(
    to: string | string[],
    monitor: {
      monitorId: string;
      monitorName: string;
      monitorUrl: string;
      statusCode: number;
      responseTime: number;
      region: string;
      recoveredAt: Date;
      downtimeDuration: string;
    },
  ): Promise<EmailResult> {
    const variables: UptimeUpVariables = {
      monitorName: monitor.monitorName,
      monitorUrl: monitor.monitorUrl,
      statusCode: monitor.statusCode.toString(),
      responseTime: `${monitor.responseTime}ms`,
      region: monitor.region,
      recoveredAt: monitor.recoveredAt.toLocaleString("en-US", {
        dateStyle: "medium",
        timeStyle: "short",
      }),
      downtimeDuration: monitor.downtimeDuration,
      monitorLink: `${this.core.appUrl}/uptime/${monitor.monitorId}`,
    };

    const subject = `[${this.core.appName}] RECOVERED: ${monitor.monitorName}`;
    return this.core.sendToRecipients(
      to,
      subject,
      EmailTemplateType.UPTIME_UP,
      variables,
    );
  }

  /**
   * Send organization uptime report email
   */
  async sendUptimeReportEmail(
    to: string | string[],
    firstName: string,
    lastName: string,
    report: {
      organizationName: string;
      periodRange: string;
      overallUptime: number;
      endpoints: Array<{
        name: string;
        url: string;
        status: "UP" | "DOWN" | "DEGRADED" | "PAUSED";
        uptimePercent: number;
        responseTime: number;
        region: string;
        sslDaysRemaining?: number;
      }>;
      regions: Array<{
        region: string;
        monitorsCount: number;
        avgUptime: number;
        avgResponseTime: number;
      }>;
      needsAttention: Array<{
        name: string;
        url: string;
        status: string;
        uptimePercent: number;
        consecutiveDownCount: number;
        lastCheckAt: string;
      }>;
    },
  ): Promise<EmailResult> {
    const statusColorMap: Record<
      string,
      { color: string; bgColor: string; barColor: string }
    > = {
      UP: { color: "#16a34a", bgColor: "#f0fdf4", barColor: "#16a34a" },
      DOWN: { color: "#dc2626", bgColor: "#fef2f2", barColor: "#dc2626" },
      DEGRADED: { color: "#d97706", bgColor: "#fffbeb", barColor: "#d97706" },
      PAUSED: { color: "#64748b", bgColor: "#f1f5f9", barColor: "#94a3b8" },
    };

    const overallColor =
      report.overallUptime >= 99
        ? "#16a34a"
        : report.overallUptime >= 95
          ? "#d97706"
          : "#dc2626";

    const endpoints: EndpointStatusRow[] = report.endpoints.map((ep) => {
      const colors = statusColorMap[ep.status] || statusColorMap.PAUSED;
      return {
        name: ep.name,
        url: ep.url,
        status: ep.status,
        statusColor: colors.color,
        statusBgColor: colors.bgColor,
        uptimePercent: `${ep.uptimePercent.toFixed(2)}%`,
        uptimeBarWidth: Math.round(ep.uptimePercent),
        uptimeBarColor: colors.barColor,
        responseTime: `${ep.responseTime}ms`,
        region: ep.region,
        hasSSLWarning:
          ep.sslDaysRemaining !== undefined && ep.sslDaysRemaining <= 30,
        sslDaysRemaining: ep.sslDaysRemaining?.toString(),
      };
    });

    const sslWarnings: SSLWarningItem[] = report.endpoints
      .filter(
        (ep) => ep.sslDaysRemaining !== undefined && ep.sslDaysRemaining <= 30,
      )
      .map((ep) => ({
        monitorName: ep.name,
        url: ep.url,
        daysUntilExpiry: ep.sslDaysRemaining!.toString(),
        expiryDate: "",
        urgencyColor: ep.sslDaysRemaining! <= 7 ? "#dc2626" : "#d97706",
      }));

    const needsAttention: NeedsAttentionItem[] = report.needsAttention.map(
      (item) => {
        const colors = statusColorMap[item.status] || statusColorMap.PAUSED;
        return {
          name: item.name,
          url: item.url,
          status: item.status,
          statusColor: colors.color,
          uptimePercent: `${item.uptimePercent.toFixed(2)}%`,
          consecutiveDownCount: item.consecutiveDownCount.toString(),
          lastCheckAt: item.lastCheckAt,
        };
      },
    );

    const variables: UptimeReportVariables = {
      reportTitle: `${report.organizationName} — Uptime Report`,
      firstName,
      lastName,
      organizationName: report.organizationName,
      periodRange: report.periodRange,
      generatedAt: new Date().toLocaleString("en-US", {
        dateStyle: "medium",
        timeStyle: "short",
      }),
      overallUptime: report.overallUptime,
      overallUptimeDisplay: `${report.overallUptime.toFixed(2)}%`,
      overallUptimeColor: overallColor,
      totalEndpoints: report.endpoints.length.toString(),
      endpointsUp: report.endpoints
        .filter((e) => e.status === "UP")
        .length.toString(),
      endpointsDown: report.endpoints
        .filter((e) => e.status === "DOWN")
        .length.toString(),
      endpointsDegraded: report.endpoints
        .filter((e) => e.status === "DEGRADED")
        .length.toString(),
      endpoints,
      hasMultipleRegions: report.regions.length > 1,
      regions: report.regions.map((r) => ({
        region: r.region,
        monitorsCount: r.monitorsCount.toString(),
        avgUptime: `${r.avgUptime.toFixed(2)}%`,
        avgResponseTime: `${r.avgResponseTime}ms`,
      })),
      hasSSLWarnings: sslWarnings.length > 0,
      sslWarnings,
      hasNeedsAttention: needsAttention.length > 0,
      needsAttention,
      reportLink: `${this.core.appUrl}/uptime`,
    };

    const subject = `[${this.core.appName}] Uptime Report: ${report.organizationName} — ${report.periodRange}`;
    return this.core.sendToRecipients(
      to,
      subject,
      EmailTemplateType.UPTIME_REPORT,
      variables,
    );
  }
}
