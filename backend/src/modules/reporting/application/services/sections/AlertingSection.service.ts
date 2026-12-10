import { Injectable, Logger } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, Between, In } from "typeorm";
import { ConfigService } from "@nestjs/config";
import type { ReportSectionResult } from "./UtilizationSection.service";

// Cross-module read-only access to alerting entities
import { AlertInstanceEntity } from "../../../../alerting/infrastructure/entities/AlertInstance.entity";
import { AlertRuleEntity } from "../../../../alerting/infrastructure/entities/AlertRule.entity";

@Injectable()
export class AlertingSectionService {
  private readonly logger = new Logger(AlertingSectionService.name);
  private readonly useMock: boolean;

  constructor(
    @InjectRepository(AlertInstanceEntity)
    private readonly alertInstanceRepo: Repository<AlertInstanceEntity>,
    @InjectRepository(AlertRuleEntity)
    private readonly alertRuleRepo: Repository<AlertRuleEntity>,
    private readonly configService: ConfigService,
  ) {
    this.useMock =
      this.configService.get<string>("TELEMETRYFLOW_USE_MOCK", "false") ===
      "true";
  }

  async generate(
    organizationId: string,
    periodStart: Date,
    periodEnd: Date,
    _filters?: Record<string, unknown>,
  ): Promise<ReportSectionResult> {
    this.logger.log(
      `Generating alerting section for org ${organizationId} (useMock: ${this.useMock})`,
    );

    if (this.useMock) {
      return this.generateMockData(periodStart, periodEnd);
    }

    return this.generateRealData(organizationId, periodStart, periodEnd);
  }

  private async generateRealData(
    organizationId: string,
    periodStart: Date,
    periodEnd: Date,
  ): Promise<ReportSectionResult> {
    // Query alert instances within the report period
    const instances = await this.alertInstanceRepo.find({
      where: {
        organizationId,
        startsAt: Between(periodStart, periodEnd),
      },
      order: { startsAt: "ASC" },
    });

    // Query active (non-resolved) instances for "Open Alerts" metric
    const openInstances = await this.alertInstanceRepo.count({
      where: {
        organizationId,
        status: In(["firing", "acknowledged"]),
      },
    });

    // Query all enabled alert rules for the "Top Alert Rules" table
    const rules = await this.alertRuleRepo.find({
      where: { organizationId, enabled: true },
      order: { name: "ASC" },
    });

    // Calculate metrics
    const totalAlerts = instances.length;
    const criticalCount = instances.filter(
      (i) => i.severity === "critical",
    ).length;
    const warningCount = instances.filter(
      (i) => i.severity === "warning",
    ).length;
    const infoCount = instances.filter((i) => i.severity === "info").length;
    const resolvedInstances = instances.filter(
      (i) => i.status === "resolved" && i.resolvedAt,
    );
    const resolutionRate =
      totalAlerts > 0
        ? Math.round((resolvedInstances.length / totalAlerts) * 100)
        : 100;

    // Calculate MTTR (Mean Time To Resolve) in minutes
    let mttr = 0;
    if (resolvedInstances.length > 0) {
      const totalResolutionMs = resolvedInstances.reduce((sum, inst) => {
        const resolveTime =
          inst.resolvedAt!.getTime() - inst.startsAt.getTime();
        return sum + resolveTime;
      }, 0);
      mttr = Math.round(totalResolutionMs / resolvedInstances.length / 60000);
    }

    // Build time-series trend data
    const duration = periodEnd.getTime() - periodStart.getTime();
    const points = Math.min(
      Math.max(Math.floor(duration / (3600 * 1000)), 1),
      168,
    );
    const interval = duration / points;

    const trendData: [number, number][] = [];
    for (let i = 0; i < points; i++) {
      const bucketStart = periodStart.getTime() + i * interval;
      const bucketEnd = bucketStart + interval;
      const count = instances.filter(
        (inst) =>
          inst.startsAt.getTime() >= bucketStart &&
          inst.startsAt.getTime() < bucketEnd,
      ).length;
      trendData.push([bucketStart, count]);
    }

    // Build "Top Alert Rules" table — group instances by rule, count triggers
    const ruleStats = new Map<
      string,
      {
        name: string;
        triggers: number;
        totalResolutionMs: number;
        resolvedCount: number;
        severity: string;
      }
    >();

    for (const inst of instances) {
      const existing = ruleStats.get(inst.alertRuleId);
      const resolutionMs =
        inst.status === "resolved" && inst.resolvedAt
          ? inst.resolvedAt.getTime() - inst.startsAt.getTime()
          : 0;

      if (existing) {
        existing.triggers++;
        if (resolutionMs > 0) {
          existing.totalResolutionMs += resolutionMs;
          existing.resolvedCount++;
        }
      } else {
        const rule = rules.find((r) => r.id === inst.alertRuleId);
        ruleStats.set(inst.alertRuleId, {
          name: rule?.name || inst.title || "Unknown Rule",
          triggers: 1,
          totalResolutionMs: resolutionMs,
          resolvedCount: resolutionMs > 0 ? 1 : 0,
          severity: inst.severity,
        });
      }
    }

    const topRules = Array.from(ruleStats.values())
      .sort((a, b) => b.triggers - a.triggers)
      .slice(0, 10)
      .map((stat) => ({
        rule: stat.name,
        triggers: stat.triggers,
        avgResolution:
          stat.resolvedCount > 0
            ? Math.round(stat.totalResolutionMs / stat.resolvedCount / 60000)
            : 0,
        severity: stat.severity,
      }));

    this.logger.log(
      `Alerting section: ${totalAlerts} total, ${criticalCount} critical, ${warningCount} warning, MTTR ${mttr}min`,
    );

    return {
      type: "alerting",
      title: "Alert Summary",
      metrics: [
        {
          label: "Info",
          value: infoCount,
          unit: "",
          status: "good",
        },
        {
          label: "Critical",
          value: criticalCount,
          unit: "",
          status:
            criticalCount > 5
              ? "critical"
              : criticalCount > 0
                ? "warning"
                : "good",
        },
        {
          label: "Warning",
          value: warningCount,
          unit: "",
          status: warningCount > 20 ? "warning" : "good",
        },
        {
          label: "MTTR",
          value: mttr,
          unit: "min",
          status: mttr > 60 ? "critical" : mttr > 30 ? "warning" : "good",
        },
        {
          label: "Open Alerts",
          value: openInstances,
          unit: "",
          status:
            openInstances > 10
              ? "critical"
              : openInstances > 5
                ? "warning"
                : "good",
        },
        {
          label: "Resolved",
          value: resolvedInstances.length,
          unit: "",
          status: "good",
        },
        {
          label: "Resolution Rate",
          value: resolutionRate,
          unit: "%",
          status:
            resolutionRate < 80
              ? "critical"
              : resolutionRate < 95
                ? "warning"
                : "good",
        },
        {
          label: "Total Alerts",
          value: totalAlerts,
          unit: "",
          status:
            totalAlerts > 50
              ? "critical"
              : totalAlerts > 20
                ? "warning"
                : "good",
        },
      ],
      charts: [
        {
          title: "Alerts by Severity",
          type: "bar",
          unit: "count",
          description:
            "Total alert count broken down by severity (Critical, Warning, Info) for the period",
          signal: "alerting",
          query: "FETCH alerts AGGREGATE count() GROUP BY severity",
          series: [
            {
              name: "Critical",
              data: [[0, criticalCount]] as [number, number][],
            },
            {
              name: "Warning",
              data: [[1, warningCount]] as [number, number][],
            },
            {
              name: "Info",
              data: [[2, infoCount]] as [number, number][],
            },
          ],
        },
        {
          title: "Alert Trend",
          type: "timeseries",
          unit: "count",
          description:
            "Number of alerts fired per time bucket over the report period",
          signal: "alerting",
          query:
            "FETCH alerts AGGREGATE count() GROUP BY hour INTERVAL {{interval}}",
          series: [
            {
              name: "Alerts",
              data: trendData,
            },
          ],
        },
      ],
      tables: [
        {
          title: "Top Alert Rules",
          columns: [
            { key: "rule", title: "Rule Name" },
            { key: "triggers", title: "Triggers" },
            { key: "avgResolution", title: "Avg Resolution (min)" },
            { key: "severity", title: "Severity" },
          ],
          rows: topRules,
        },
      ],
    };
  }

  private generateMockData(
    periodStart: Date,
    periodEnd: Date,
  ): ReportSectionResult {
    const duration = periodEnd.getTime() - periodStart.getTime();
    const points = Math.min(Math.floor(duration / (3600 * 1000)), 168);
    const interval = duration / points;

    return {
      type: "alerting",
      title: "Alert Summary",
      metrics: [
        { label: "Info", value: 24, unit: "", status: "good" },
        { label: "Critical", value: 3, unit: "", status: "warning" },
        { label: "Warning", value: 15, unit: "", status: "good" },
        { label: "MTTR", value: 18, unit: "min", status: "good" },
        { label: "Open Alerts", value: 7, unit: "", status: "warning" },
        { label: "Resolved", value: 35, unit: "", trend: 5, status: "good" },
        { label: "Resolution Rate", value: 94, unit: "%", status: "good" },
        { label: "Total Alerts", value: 42, unit: "", status: "warning" },
      ],
      charts: [
        {
          title: "Alerts by Severity",
          type: "bar",
          unit: "count",
          description:
            "Total alert count broken down by severity (Critical, Warning, Info) for the period",
          signal: "alerting",
          query: "FETCH alerts AGGREGATE count() GROUP BY severity",
          series: [
            { name: "Critical", data: [[0, 3]] as [number, number][] },
            { name: "Warning", data: [[1, 15]] as [number, number][] },
            { name: "Info", data: [[2, 24]] as [number, number][] },
          ],
        },
        {
          title: "Alert Trend",
          type: "timeseries",
          unit: "count",
          description:
            "Number of alerts fired per time bucket over the report period",
          signal: "alerting",
          query:
            "FETCH alerts AGGREGATE count() GROUP BY hour INTERVAL {{interval}}",
          series: [
            {
              name: "Alerts",
              data: Array.from(
                { length: points },
                (_, i) =>
                  [
                    periodStart.getTime() + i * interval,
                    Math.floor(Math.random() * 5) + (i % 12 === 6 ? 3 : 0),
                  ] as [number, number],
              ),
            },
          ],
        },
      ],
      tables: [
        {
          title: "Top Alert Rules",
          columns: [
            { key: "rule", title: "Rule Name" },
            { key: "triggers", title: "Triggers" },
            { key: "avgResolution", title: "Avg Resolution (min)" },
            { key: "severity", title: "Severity" },
          ],
          rows: [
            {
              rule: "High CPU Usage",
              triggers: 8,
              avgResolution: 15,
              severity: "warning",
            },
            {
              rule: "Memory Leak Detected",
              triggers: 5,
              avgResolution: 45,
              severity: "critical",
            },
            {
              rule: "API Response Time",
              triggers: 12,
              avgResolution: 8,
              severity: "warning",
            },
            {
              rule: "Database Connection Pool",
              triggers: 3,
              avgResolution: 22,
              severity: "critical",
            },
            {
              rule: "Disk Space Low",
              triggers: 6,
              avgResolution: 120,
              severity: "warning",
            },
          ],
        },
      ],
    };
  }
}
