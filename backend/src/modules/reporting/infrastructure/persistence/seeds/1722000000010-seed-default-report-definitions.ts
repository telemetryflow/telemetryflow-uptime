import { randomUUID } from "crypto";
import { DataSource } from "typeorm";
import { BaseSeed } from "../../../../../database/shared/BaseSeed";
import {
  SEED_ORGANIZATIONS,
  BRAND_IDENTITY,
} from "../../../../../database/shared/SeedTenancy";
import { ReportDefinitionEntity } from "../../entities/ReportDefinition.entity";

/**
 * Seed default report definitions (Daily, Weekly, Monthly) for all organizations.
 * Migration range: 1722* (Reporting module)
 *
 * ALWAYS RUNS regardless of TELEMETRYFLOW_USE_MOCK setting:
 * - When TELEMETRYFLOW_USE_MOCK=false: Section services use real ClickHouse/PostgreSQL data
 * - When TELEMETRYFLOW_USE_MOCK=true: Section services use mock data
 *
 * Report definitions are required for both modes to enable UI and scheduled reports.
 */
export class SeedDefaultReportDefinitions extends BaseSeed {
  name = "SeedDefaultReportDefinitions";
  moduleName = "reporting";
  order = 1722000000010;
  dependencies = ["DefaultUsersSeed", "OrganizationsSeed"];

  async run(dataSource: DataSource): Promise<void> {
    const reportDefinitionRepo = dataSource.getRepository(ReportDefinitionEntity);

    const useMock = process.env.TELEMETRYFLOW_USE_MOCK === "true";
    const dataMode = useMock ? "mock data" : "real data";

    this.log(`Seeding report definitions for all organizations (${dataMode} mode)...`);

    // Email-recipient branding label for SeedTenancy-known orgs (code → label).
    const labelByCode: Record<string, string> = {};
    for (const o of SEED_ORGANIZATIONS) labelByCode[o.code] = o.emailLabel;

    // Loop EVERY organization in the DB (not just the hardcoded SeedTenancy list)
    // so any org — current or future — gets the default report definitions.
    const dbOrgs = (await dataSource.query(
      `SELECT organization_id, code FROM organizations WHERE deleted_at IS NULL`,
    )) as Array<{ organization_id: string; code: string }>;

    let totalInserted = 0;
    let totalSkipped = 0;

    for (const dbOrg of dbOrgs) {
      const organizationId = dbOrg.organization_id;
      const label = labelByCode[dbOrg.code] ?? String(dbOrg.code).toLowerCase();

      // Prefer the branded admin user; fall back to any user of the org so a new
      // org still gets a valid created_by.
      const adminUser =
        (await this.findRecord<{ id: string }>(dataSource, "users", {
          email: `administrator.${label}@${BRAND_IDENTITY.domain}`,
        })) ??
        ((await dataSource.query(
          `SELECT id FROM users WHERE organization_id = $1 LIMIT 1`,
          [organizationId],
        )) as Array<{ id: string }>)[0];
      if (!adminUser) {
        this.logError(`No user found for org ${dbOrg.code}, skipping report seed.`);
        continue;
      }
      const createdBy = adminUser.id;

      const reports: Partial<ReportDefinitionEntity>[] = [
        {
          id: randomUUID(),
          organizationId,
          name: "Daily Observability Report",
          description:
            "Automated daily report with service reliability, utilization, and alerting metrics",
          type: "observability",
          schedule: "daily",
          scheduleConfig: { hour: 8, timezone: "Asia/Jakarta" },
          enabled: true,
          sections: [
            { type: "reliability", title: "Service Reliability", enabled: true, order: 1 },
            { type: "utilization", title: "System Utilization",  enabled: true, order: 2 },
            { type: "alerting",    title: "Alert Summary",       enabled: true, order: 3 },
          ],
          filters: {},
          recipients: [`administrator.${label}@telemetryflow.id`],
          createdBy,
        },
        {
          id: randomUUID(),
          organizationId,
          name: "Weekly Observability Report",
          description:
            "Automated weekly report with week-over-week comparison and performance trends",
          type: "observability",
          schedule: "weekly",
          scheduleConfig: { hour: 8, dayOfWeek: 1, timezone: "Asia/Jakarta" },
          enabled: true,
          sections: [
            { type: "reliability",     title: "Service Reliability", enabled: true, order: 1 },
            { type: "utilization",     title: "System Utilization",  enabled: true, order: 2 },
            { type: "alerting",        title: "Alert Summary",       enabled: true, order: 3 },
            { type: "user_management", title: "User Activity",       enabled: true, order: 4 },
          ],
          filters: {},
          recipients: [
            `administrator.${label}@telemetryflow.id`,
            `developer.${label}@telemetryflow.id`,
          ],
          createdBy,
        },
        {
          id: randomUUID(),
          organizationId,
          name: "Monthly Executive Report",
          description:
            "Automated monthly executive summary with SLA metrics, trends, and top incidents",
          type: "executive",
          schedule: "monthly",
          scheduleConfig: { hour: 8, dayOfMonth: 1, timezone: "Asia/Jakarta" },
          enabled: true,
          sections: [
            { type: "reliability",     title: "Service Reliability & SLA",  enabled: true, order: 1 },
            { type: "utilization",     title: "Resource Utilization",        enabled: true, order: 2 },
            { type: "alerting",        title: "Incident Analysis",           enabled: true, order: 3 },
            { type: "user_management", title: "User Growth & Activity",      enabled: true, order: 4 },
          ],
          filters: {},
          recipients: [
            `superadmin.${label}@telemetryflow.id`,
            `administrator.${label}@telemetryflow.id`,
          ],
          createdBy,
        },
        {
          id: randomUUID(),
          organizationId,
          name: "Daily Alert Digest",
          description:
            "Daily digest of all alerts fired, resolved, and ongoing with MTTR analysis",
          type: "alerting",
          schedule: "daily",
          scheduleConfig: { hour: 9, timezone: "Asia/Jakarta" },
          enabled: true,
          sections: [
            { type: "alerting", title: "Alert Summary", enabled: true, order: 1 },
          ],
          filters: {},
          recipients: [
            `administrator.${label}@telemetryflow.id`,
            `oncall.${label}@telemetryflow.id`,
          ],
          createdBy,
        },
        {
          id: randomUUID(),
          organizationId,
          name: "Weekly User Activity",
          description:
            "Weekly report on user activity, login patterns, and access metrics",
          type: "user_management",
          schedule: "weekly",
          scheduleConfig: { hour: 9, dayOfWeek: 5, timezone: "Asia/Jakarta" },
          enabled: true,
          sections: [
            { type: "user_management", title: "User Activity", enabled: true, order: 1 },
          ],
          filters: {},
          recipients: [
            `administrator.${label}@telemetryflow.id`,
            `security.${label}@telemetryflow.id`,
          ],
          createdBy,
        },
        {
          id: randomUUID(),
          organizationId,
          name: "Monthly SLA Report",
          description:
            "Monthly SLA compliance report for customer-facing services with uptime and latency breakdowns",
          type: "reliability",
          schedule: "monthly",
          scheduleConfig: { hour: 8, dayOfMonth: 1, timezone: "Asia/Jakarta" },
          enabled: true,
          sections: [
            { type: "reliability", title: "Service Reliability & SLA", enabled: true, order: 1 },
          ],
          filters: {},
          recipients: [
            `superadmin.${label}@telemetryflow.id`,
            `sre.${label}@telemetryflow.id`,
          ],
          createdBy,
        },
        {
          id: randomUUID(),
          organizationId,
          name: "Monthly Observability Report",
          description:
            "Comprehensive monthly observability report with reliability, utilization, alerting, and uptime analysis",
          type: "observability",
          schedule: "monthly",
          scheduleConfig: { hour: 8, dayOfMonth: 1, timezone: "Asia/Jakarta" },
          enabled: true,
          sections: [
            { type: "reliability",     title: "Service Reliability", enabled: true, order: 1 },
            { type: "utilization",     title: "System Utilization",  enabled: true, order: 2 },
            { type: "alerting",        title: "Alert Summary",       enabled: true, order: 3 },
            { type: "uptime",          title: "Uptime",              enabled: true, order: 4 },
            { type: "user_management", title: "User Activity",       enabled: true, order: 5 },
          ],
          filters: {},
          recipients: [
            `superadmin.${label}@telemetryflow.id`,
            `administrator.${label}@telemetryflow.id`,
            `sre.${label}@telemetryflow.id`,
          ],
          createdBy,
        },
      ];

      let inserted = 0;
      for (const report of reports) {
        const exists = await reportDefinitionRepo.findOne({
          where: { organizationId, name: report.name as string },
        });
        if (!exists) {
          await reportDefinitionRepo.save(report);
          inserted++;
          this.log(`[${dbOrg.code}] Inserted: ${report.name}`);
        } else {
          this.log(`[${dbOrg.code}] Skipped (exists): ${report.name}`);
        }
      }

      totalInserted += inserted;
      totalSkipped += reports.length - inserted;
      this.logSuccess(`[${dbOrg.code}] ${inserted} inserted, ${reports.length - inserted} skipped`);
    }

    this.log(
      `Done: ${totalInserted} inserted, ${totalSkipped} skipped across ${dbOrgs.length} organizations (${dataMode} mode)`,
    );
  }
}
