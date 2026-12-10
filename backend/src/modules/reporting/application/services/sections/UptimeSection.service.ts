import { Injectable, Logger } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, Between } from "typeorm";
import { ConfigService } from "@nestjs/config";
import type { ReportSectionResult } from "./UtilizationSection.service";

// Cross-module read-only access to uptime entities
import { MonitorEntity } from "../../../../monitoring/uptime/infrastructure/persistence/entities/Monitor.entity";
import { UptimeCheckEntity } from "../../../../monitoring/uptime/infrastructure/persistence/entities/UptimeCheck.entity";

@Injectable()
export class UptimeSectionService {
  private readonly logger = new Logger(UptimeSectionService.name);
  private readonly useMock: boolean;

  constructor(
    @InjectRepository(MonitorEntity)
    private readonly monitorRepo: Repository<MonitorEntity>,
    @InjectRepository(UptimeCheckEntity)
    private readonly checkRepo: Repository<UptimeCheckEntity>,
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
      `Generating uptime section for org ${organizationId} (useMock: ${this.useMock})`,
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
    try {
      // Get all monitors for this org
      const monitors = await this.monitorRepo.find({
        where: { organizationId },
      });

      if (monitors.length === 0) {
        return this.generateEmptyResult();
      }

      const monitorIds = monitors.map((m) => m.id);

      // Get checks in the period for these monitors
      const checks = await this.checkRepo.find({
        where: {
          monitorId: monitorIds.length === 1 ? monitorIds[0] : undefined,
          checkedAt: Between(periodStart, periodEnd),
        },
      });

      // For multiple monitors, filter manually (TypeORM In() limitation with Between)
      const filteredChecks =
        monitorIds.length > 1
          ? checks.filter((c) => monitorIds.includes(c.monitorId))
          : checks;

      const totalChecks = filteredChecks.length;
      const successChecks = filteredChecks.filter(
        (c) => c.status === "success",
      ).length;
      const failedChecks = totalChecks - successChecks;

      const uptimePct =
        totalChecks > 0
          ? Math.round((successChecks / totalChecks) * 10000) / 100
          : 100;

      const responseTimes = filteredChecks
        .filter((c) => c.responseTime > 0)
        .map((c) => c.responseTime);

      const avgResponseTime =
        responseTimes.length > 0
          ? Math.round(
              responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length,
            )
          : 0;

      const maxResponseTime =
        responseTimes.length > 0 ? Math.max(...responseTimes) : 0;

      // Per-monitor summary table
      const monitorRows = monitors.slice(0, 10).map((monitor) => {
        const monChecks = filteredChecks.filter(
          (c) => c.monitorId === monitor.id,
        );
        const monSuccess = monChecks.filter(
          (c) => c.status === "success",
        ).length;
        const monUptime =
          monChecks.length > 0
            ? Math.round((monSuccess / monChecks.length) * 10000) / 100
            : 100;
        const monResponseTimes = monChecks
          .filter((c) => c.responseTime > 0)
          .map((c) => c.responseTime);
        const monAvgResponse =
          monResponseTimes.length > 0
            ? Math.round(
                monResponseTimes.reduce((a, b) => a + b, 0) /
                  monResponseTimes.length,
              )
            : 0;

        return {
          monitor: monitor.name,
          monitor_sub: monitor.url,
          uptime: `${monUptime}%`,
          avgResponse: `${monAvgResponse}ms`,
          checks: monChecks.length,
          status: monitor.status,
        };
      });

      return {
        type: "uptime",
        title: "Uptime",
        metrics: [
          {
            label: "Overall Uptime",
            value: uptimePct,
            unit: "%",
            status:
              uptimePct >= 99.9
                ? "good"
                : uptimePct >= 99
                  ? "warning"
                  : "critical",
          },
          {
            label: "Avg Response Time",
            value: avgResponseTime,
            unit: "ms",
            status:
              avgResponseTime < 200
                ? "good"
                : avgResponseTime < 500
                  ? "warning"
                  : "critical",
          },
          {
            label: "Active Monitors",
            value: monitors.filter((m) => m.isActive).length,
            unit: "",
            status: "good",
          },
          {
            label: "Peak Response",
            value: maxResponseTime,
            unit: "ms",
            status:
              maxResponseTime < 500
                ? "good"
                : maxResponseTime < 1000
                  ? "warning"
                  : "critical",
          },
          {
            label: "Success Checks",
            value: successChecks,
            unit: "",
            status: "good",
          },
          {
            label: "Failed Checks",
            value: failedChecks,
            unit: "",
            status:
              failedChecks === 0
                ? "good"
                : failedChecks < 5
                  ? "warning"
                  : "critical",
          },
          {
            label: "Total Checks",
            value: totalChecks,
            unit: "",
            status: "good",
          },
          {
            label: "Total Monitors",
            value: monitors.length,
            unit: "",
            status: "good",
          },
        ],
        charts: [],
        tables: [
          {
            title: "Monitor Summary",
            columns: [
              { key: "monitor", title: "Monitor" },
              { key: "uptime", title: "Uptime %" },
              { key: "avgResponse", title: "Avg Response" },
              { key: "checks", title: "Total Checks" },
              { key: "status", title: "Status" },
            ],
            rows: monitorRows,
          },
        ],
      };
    } catch (error) {
      this.logger.error(
        `Failed to query uptime data: ${error instanceof Error ? error.message : String(error)}`,
      );
      throw error;
    }
  }

  private generateEmptyResult(): ReportSectionResult {
    return {
      type: "uptime",
      title: "Uptime",
      metrics: [
        { label: "Overall Uptime", value: 100, unit: "%", status: "good" },
        { label: "Active Monitors", value: 0, unit: "", status: "good" },
      ],
      charts: [],
      tables: [
        {
          title: "Monitor Summary",
          columns: [
            { key: "monitor", title: "Monitor" },
            { key: "uptime", title: "Uptime %" },
            { key: "avgResponse", title: "Avg Response" },
            { key: "status", title: "Status" },
          ],
          rows: [],
        },
      ],
    };
  }

  private generateMockData(
    _periodStart: Date,
    _periodEnd: Date,
  ): ReportSectionResult {
    return {
      type: "uptime",
      title: "Uptime",
      metrics: [
        {
          label: "Overall Uptime",
          value: 99.97,
          unit: "%",
          trend: 0.02,
          status: "good",
        },
        {
          label: "Avg Response Time",
          value: 142,
          unit: "ms",
          trend: -12,
          status: "good",
        },
        { label: "Active Monitors", value: 12, unit: "", status: "good" },
        {
          label: "Peak Response",
          value: 812,
          unit: "ms",
          trend: 45,
          status: "warning",
        },
        {
          label: "Success Checks",
          value: 4319,
          unit: "",
          trend: 0,
          status: "good",
        },
        { label: "Failed Checks", value: 1, unit: "", status: "good" },
        { label: "Total Checks", value: 4320, unit: "", status: "good" },
        {
          label: "Total Monitors",
          value: 12,
          unit: "",
          trend: 0,
          status: "good",
        },
      ],
      charts: [],
      tables: [
        {
          title: "Monitor Summary",
          columns: [
            { key: "monitor", title: "Monitor" },
            { key: "uptime", title: "Uptime %" },
            { key: "avgResponse", title: "Avg Response" },
            { key: "checks", title: "Total Checks" },
            { key: "status", title: "Status" },
          ],
          rows: [
            {
              monitor: "API Gateway",
              monitor_sub: "https://api.telemetryflow.io/health",
              uptime: "99.99%",
              avgResponse: "52ms",
              checks: 1440,
              status: "up",
            },
            {
              monitor: "Payment Service",
              monitor_sub: "https://payments.telemetryflow.io/health",
              uptime: "99.95%",
              avgResponse: "128ms",
              checks: 1440,
              status: "up",
            },
            {
              monitor: "User Service",
              monitor_sub: "https://users.telemetryflow.io/health",
              uptime: "99.98%",
              avgResponse: "67ms",
              checks: 1440,
              status: "up",
            },
            {
              monitor: "Auth Service",
              monitor_sub: "https://auth.telemetryflow.io/health",
              uptime: "100%",
              avgResponse: "34ms",
              checks: 1440,
              status: "up",
            },
            {
              monitor: "Notification Service",
              monitor_sub: "https://notify.telemetryflow.io/health",
              uptime: "99.92%",
              avgResponse: "95ms",
              checks: 1440,
              status: "degraded",
            },
          ],
        },
      ],
    };
  }
}
