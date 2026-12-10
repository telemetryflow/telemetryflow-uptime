import { Injectable, Logger } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, Between } from "typeorm";
import { ConfigService } from "@nestjs/config";
import { ClickHouseService } from "../../../../../shared/clickhouse/clickhouse.service";
import type { ReportSectionResult } from "./UtilizationSection.service";
import { UserEntity } from "../../../../iam/infrastructure/persistence/entities/User.entity";

@Injectable()
export class UserManagementSectionService {
  private readonly logger = new Logger(UserManagementSectionService.name);
  private readonly useMock: boolean;
  private readonly database: string;

  constructor(
    @InjectRepository(UserEntity)
    private readonly userRepo: Repository<UserEntity>,
    private readonly clickHouseService: ClickHouseService,
    private readonly configService: ConfigService,
  ) {
    this.useMock =
      this.configService.get<string>("TELEMETRYFLOW_USE_MOCK", "false") ===
      "true";
    this.database = this.configService.get<string>(
      "CLICKHOUSE_DB",
      "telemetryflow_db",
    );
  }

  async generate(
    organizationId: string,
    periodStart: Date,
    periodEnd: Date,
    filters?: Record<string, unknown>,
  ): Promise<ReportSectionResult> {
    this.logger.log(
      `Generating user management section for org ${organizationId} (useMock: ${this.useMock})`,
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
    const duration = periodEnd.getTime() - periodStart.getTime();
    const points = Math.min(Math.floor(duration / (3600 * 1000)), 168);
    const interval = duration / points;

    try {
      // PostgreSQL: Active users count for this org
      const activeUsers = await this.userRepo.count({
        where: { organization_id: organizationId, isActive: true },
      });

      // PostgreSQL: New users created during the period
      const newUsers = await this.userRepo.count({
        where: {
          organization_id: organizationId,
          createdAt: Between(periodStart, periodEnd),
        },
      });

      // PostgreSQL: Top users who logged in during period, ordered by loginCount
      const topUsers = await this.userRepo.find({
        where: {
          organization_id: organizationId,
          isActive: true,
          lastLoginAt: Between(periodStart, periodEnd),
        },
        order: { loginCount: "DESC" },
        take: 5,
        select: ["email", "firstName", "lastName", "loginCount", "lastLoginAt"],
      });

      const chPeriodStart = periodStart
        .toISOString()
        .replace("T", " ")
        .slice(0, 23);
      const chPeriodEnd = periodEnd
        .toISOString()
        .replace("T", " ")
        .slice(0, 23);

      // ClickHouse: DAU per day (distinct users with successful logins)
      const dauQuery = `
        SELECT
          toDate(timestamp) as day,
          uniq(user_id) as dau
        FROM ${this.database}.audit_logs
        WHERE organization_id = {organizationId:String}
          AND timestamp >= {periodStart:DateTime64(3)}
          AND timestamp < {periodEnd:DateTime64(3)}
          AND event_type = 'AUTH'
          AND action = 'LOGIN'
          AND result = 'SUCCESS'
        GROUP BY day
        ORDER BY day ASC
      `;
      const dauResult = await this.clickHouseService.getClient().query({
        query: dauQuery,
        query_params: {
          organizationId,
          periodStart: chPeriodStart,
          periodEnd: chPeriodEnd,
        },
        format: "JSONEachRow",
      });
      const dauRows: Array<{ day: string; dau: number }> =
        await dauResult.json();

      const avgDAU =
        dauRows.length > 0
          ? Math.round(
              dauRows.reduce((s, r) => s + Number(r.dau), 0) / dauRows.length,
            )
          : 0;

      // ClickHouse: WAU (distinct users over full period)
      const wauQuery = `
        SELECT uniq(user_id) as wau
        FROM ${this.database}.audit_logs
        WHERE organization_id = {organizationId:String}
          AND timestamp >= {periodStart:DateTime64(3)}
          AND timestamp < {periodEnd:DateTime64(3)}
          AND event_type = 'AUTH'
          AND action = 'LOGIN'
          AND result = 'SUCCESS'
      `;
      const wauResult = await this.clickHouseService.getClient().query({
        query: wauQuery,
        query_params: {
          organizationId,
          periodStart: chPeriodStart,
          periodEnd: chPeriodEnd,
        },
        format: "JSONEachRow",
      });
      const wauRows: Array<{ wau: number }> = await wauResult.json();
      const wau = wauRows.length > 0 ? Number(wauRows[0].wau) : 0;

      // ClickHouse: Login success rate
      const loginStatsQuery = `
        SELECT
          countIf(result = 'SUCCESS') as success_logins,
          count() as total_logins
        FROM ${this.database}.audit_logs
        WHERE organization_id = {organizationId:String}
          AND timestamp >= {periodStart:DateTime64(3)}
          AND timestamp < {periodEnd:DateTime64(3)}
          AND event_type = 'AUTH'
          AND action = 'LOGIN'
      `;
      const loginStatsResult = await this.clickHouseService.getClient().query({
        query: loginStatsQuery,
        query_params: {
          organizationId,
          periodStart: chPeriodStart,
          periodEnd: chPeriodEnd,
        },
        format: "JSONEachRow",
      });
      const loginStats: Array<{
        success_logins: number;
        total_logins: number;
      }> = await loginStatsResult.json();
      const totalLogins =
        loginStats.length > 0 ? Number(loginStats[0].total_logins) : 0;
      const successLogins =
        loginStats.length > 0 ? Number(loginStats[0].success_logins) : 0;
      const loginSuccessRate =
        totalLogins > 0
          ? Math.round((successLogins / totalLogins) * 1000) / 10
          : 100;

      // ClickHouse: Role/permission changes
      const roleChangesQuery = `
        SELECT count() as role_changes
        FROM ${this.database}.audit_logs
        WHERE organization_id = {organizationId:String}
          AND timestamp >= {periodStart:DateTime64(3)}
          AND timestamp < {periodEnd:DateTime64(3)}
          AND event_type = 'DATA'
          AND (lower(action) LIKE '%role%' OR lower(resource) LIKE '%role%' OR lower(resource) LIKE '%permission%')
      `;
      const roleChangesResult = await this.clickHouseService.getClient().query({
        query: roleChangesQuery,
        query_params: {
          organizationId,
          periodStart: chPeriodStart,
          periodEnd: chPeriodEnd,
        },
        format: "JSONEachRow",
      });
      const roleChangesRows: Array<{ role_changes: number }> =
        await roleChangesResult.json();
      const roleChanges =
        roleChangesRows.length > 0
          ? Number(roleChangesRows[0].role_changes)
          : 0;

      // ClickHouse: User activity by hour of day
      const activityByHourQuery = `
        SELECT
          toHour(timestamp) as hour_of_day,
          uniq(user_id) as users
        FROM ${this.database}.audit_logs
        WHERE organization_id = {organizationId:String}
          AND timestamp >= {periodStart:DateTime64(3)}
          AND timestamp < {periodEnd:DateTime64(3)}
          AND event_type = 'AUTH'
        GROUP BY hour_of_day
        ORDER BY hour_of_day ASC
      `;
      const activityResult = await this.clickHouseService.getClient().query({
        query: activityByHourQuery,
        query_params: {
          organizationId,
          periodStart: chPeriodStart,
          periodEnd: chPeriodEnd,
        },
        format: "JSONEachRow",
      });
      const activityRows: Array<{ hour_of_day: number; users: number }> =
        await activityResult.json();

      // Fallback to PostgreSQL when audit_logs is empty (e.g. after ClickHouse truncation)
      let pgFallbackLogins: Array<{ lastLoginAt: Date | null }> = [];
      if (dauRows.length === 0 || activityRows.length === 0) {
        pgFallbackLogins = await this.userRepo.find({
          where: {
            organization_id: organizationId,
            lastLoginAt: Between(periodStart, periodEnd),
          },
          select: ["lastLoginAt"],
        });
      }

      const hourMap = new Map<number, number>();
      if (activityRows.length > 0) {
        activityRows.forEach((r) =>
          hourMap.set(Number(r.hour_of_day), Number(r.users)),
        );
      } else {
        pgFallbackLogins.forEach((u) => {
          if (u.lastLoginAt) {
            const hr = new Date(u.lastLoginAt).getHours();
            hourMap.set(hr, (hourMap.get(hr) ?? 0) + 1);
          }
        });
      }
      const activityByHour: [number, number][] = Array.from(
        { length: 24 },
        (_, i) => [i, hourMap.get(i) ?? 0],
      );

      // DAU time series chart (daily points)
      let dauTimeSeries: [number, number][];
      if (dauRows.length > 0) {
        dauTimeSeries = dauRows.map((r) => [
          new Date(r.day).getTime(),
          Number(r.dau),
        ]);
      } else if (pgFallbackLogins.length > 0) {
        const pgDauMap = new Map<string, number>();
        pgFallbackLogins.forEach((u) => {
          if (u.lastLoginAt) {
            const day = new Date(u.lastLoginAt).toISOString().split("T")[0];
            pgDauMap.set(day, (pgDauMap.get(day) ?? 0) + 1);
          }
        });
        dauTimeSeries = Array.from(pgDauMap.entries())
          .map(
            ([day, count]) =>
              [new Date(day).getTime(), count] as [number, number],
          )
          .sort((a, b) => a[0] - b[0]);
      } else {
        dauTimeSeries = Array.from({ length: points }, (_, i) => [
          periodStart.getTime() + i * interval,
          0,
        ]);
      }

      // Finalize DAU/WAU using PG fallback when audit_logs is empty
      const finalAvgDAU =
        dauRows.length > 0
          ? avgDAU
          : dauTimeSeries.length > 0
            ? Math.round(
                dauTimeSeries.reduce((s, [, v]) => s + v, 0) /
                  dauTimeSeries.length,
              )
            : 0;
      const finalWau = wau > 0 ? wau : pgFallbackLogins.length;

      // Top users table
      const userRows = topUsers.map((u) => ({
        username: u.email,
        logins: u.loginCount,
        actions: "-",
        lastSeen: u.lastLoginAt
          ? this.formatRelativeTime(u.lastLoginAt)
          : "Never",
      }));

      this.logger.log(
        `User management: active=${activeUsers}, new=${newUsers}, DAU=${finalAvgDAU}, WAU=${finalWau}, loginRate=${loginSuccessRate}%`,
      );

      return {
        type: "user_management",
        title: "User Management",
        metrics: [
          {
            label: "Active Users",
            value: activeUsers,
            unit: "",
            status: "good",
          },
          {
            label: "New Users",
            value: newUsers,
            unit: "",
            trend: newUsers,
            status: "good",
          },
          {
            label: "Daily Active Users (DAU)",
            value: finalAvgDAU,
            unit: "",
            status: "good",
          },
          {
            label: "Weekly Active Users (WAU)",
            value: finalWau,
            unit: "",
            status: "good",
          },
          {
            label: "Role Changes",
            value: roleChanges,
            unit: "",
            status: roleChanges > 20 ? "warning" : "good",
          },
          {
            label: "Failed Logins",
            value: totalLogins - successLogins,
            unit: "",
            trend: 0,
            status:
              totalLogins > 0 &&
              (totalLogins - successLogins) / totalLogins > 0.05
                ? "warning"
                : "good",
          },
          {
            label: "Login Success Rate",
            value: loginSuccessRate,
            unit: "%",
            status:
              loginSuccessRate >= 99
                ? "good"
                : loginSuccessRate >= 95
                  ? "warning"
                  : "critical",
          },
          {
            label: "Total Logins",
            value: totalLogins,
            unit: "",
            trend: 0,
            status: "good",
          },
        ],
        charts: [
          {
            title: "Daily Active Users",
            type: "timeseries",
            unit: "users",
            description:
              "Number of distinct active users per day over the report period",
            signal: "user_management",
            query:
              "FETCH audit_logs AGGREGATE count_distinct(user_id) GROUP BY day INTERVAL 1d",
            series: [{ name: "DAU", data: dauTimeSeries }],
          },
          {
            title: "User Activity by Hour",
            type: "bar",
            unit: "users",
            description: "Peak active users distributed by hour of day (0–23)",
            signal: "user_management",
            query:
              "FETCH audit_logs AGGREGATE count_distinct(user_id) GROUP BY hour_of_day",
            series: [{ name: "Active Users", data: activityByHour }],
          },
        ],
        tables: [
          {
            title: "Most Active Users",
            columns: [
              { key: "username", title: "Username" },
              { key: "logins", title: "Logins" },
              { key: "actions", title: "Actions" },
              { key: "lastSeen", title: "Last Seen" },
            ],
            rows: userRows,
          },
        ],
      };
    } catch (error) {
      this.logger.error(
        `Failed to query user management data: ${error instanceof Error ? error.message : String(error)}`,
      );
      throw error;
    }
  }

  private formatRelativeTime(date: Date): string {
    const diffMs = Date.now() - date.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 60) return `${diffMin} min ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr} hour${diffHr > 1 ? "s" : ""} ago`;
    const diffDay = Math.floor(diffHr / 24);
    return `${diffDay} day${diffDay > 1 ? "s" : ""} ago`;
  }

  private generateMockData(
    periodStart: Date,
    periodEnd: Date,
  ): ReportSectionResult {
    const duration = periodEnd.getTime() - periodStart.getTime();
    const points = Math.min(Math.floor(duration / (3600 * 1000)), 168);
    const interval = duration / points;

    return {
      type: "user_management",
      title: "User Management",
      metrics: [
        {
          label: "Active Users",
          value: 128,
          unit: "",
          trend: 8,
          status: "good",
        },
        { label: "New Users", value: 12, unit: "", trend: 3, status: "good" },
        {
          label: "Daily Active Users (DAU)",
          value: 89,
          unit: "",
          trend: 5,
          status: "good",
        },
        {
          label: "Weekly Active Users (WAU)",
          value: 112,
          unit: "",
          trend: 4,
          status: "good",
        },
        { label: "Role Changes", value: 5, unit: "", trend: 2, status: "good" },
        {
          label: "Failed Logins",
          value: 12,
          unit: "",
          trend: -3,
          status: "good",
        },
        {
          label: "Login Success Rate",
          value: 99.2,
          unit: "%",
          trend: 0.1,
          status: "good",
        },
        {
          label: "Total Logins",
          value: 1456,
          unit: "",
          trend: 87,
          status: "good",
        },
      ],
      charts: [
        {
          title: "Daily Active Users",
          type: "timeseries",
          unit: "users",
          description:
            "Number of distinct active users per day over the report period",
          signal: "user_management",
          query:
            "FETCH audit_logs AGGREGATE count_distinct(user_id) GROUP BY day INTERVAL 1d",
          series: [
            {
              name: "DAU",
              data: Array.from(
                { length: points },
                (_, i) =>
                  [
                    periodStart.getTime() + i * interval,
                    70 +
                      Math.random() * 30 +
                      (i % 24 > 8 && i % 24 < 18 ? 20 : 0),
                  ] as [number, number],
              ),
            },
          ],
        },
        {
          title: "User Activity by Hour",
          type: "bar",
          unit: "users",
          description: "Peak active users distributed by hour of day (0–23)",
          signal: "user_management",
          query:
            "FETCH audit_logs AGGREGATE count_distinct(user_id) GROUP BY hour_of_day",
          series: [
            {
              name: "Active Users",
              data: Array.from(
                { length: 24 },
                (_, i) =>
                  [
                    i,
                    Math.floor(
                      10 + Math.random() * 20 + (i > 8 && i < 18 ? 50 : 0),
                    ),
                  ] as [number, number],
              ),
            },
          ],
        },
      ],
      tables: [
        {
          title: "Most Active Users",
          columns: [
            { key: "username", title: "Username" },
            { key: "logins", title: "Logins" },
            { key: "actions", title: "Actions" },
            { key: "lastSeen", title: "Last Seen" },
          ],
          rows: [
            {
              username: "admin@acme.co",
              logins: 45,
              actions: 312,
              lastSeen: "2 hours ago",
            },
            {
              username: "ops-lead@acme.co",
              logins: 38,
              actions: 267,
              lastSeen: "1 hour ago",
            },
            {
              username: "dev-manager@acme.co",
              logins: 32,
              actions: 198,
              lastSeen: "3 hours ago",
            },
            {
              username: "sre-engineer@acme.co",
              logins: 28,
              actions: 175,
              lastSeen: "30 min ago",
            },
            {
              username: "analyst@acme.co",
              logins: 24,
              actions: 142,
              lastSeen: "5 hours ago",
            },
          ],
        },
      ],
    };
  }
}
