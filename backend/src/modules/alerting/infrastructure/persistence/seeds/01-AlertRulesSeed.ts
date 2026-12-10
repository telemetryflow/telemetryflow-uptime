import { DataSource } from "typeorm";
import { BaseSeed } from "@/database/shared/BaseSeed";
import {
  SEED_ORGANIZATIONS,
  BRAND_IDENTITY,
} from "../../../../../database/shared/SeedTenancy";
import { v4 as uuidv4 } from "uuid";
import { getAllRules } from "../../../domain/rules-library/registry";

export class AlertRulesSeed extends BaseSeed {
  name = "AlertRulesSeed";
  moduleName = "alerting";
  order = 1;
  dependencies = ["DefaultUsersSeed", "OrganizationsSeed"];

  async run(dataSource: DataSource): Promise<void> {
    this.log("Seeding alert rules...");

    // Every organization gets the default alert rule set (SeedTenancy driven)
    const orgs: Array<{ code: string; organizationId: string }> = [];
    for (const orgDef of SEED_ORGANIZATIONS) {
      const org = await this.findRecord<{ organization_id: string }>(
        dataSource, "organizations", { code: orgDef.code },
      );
      if (org) orgs.push({ code: orgDef.code, organizationId: org.organization_id });
      else this.logError(`Organization (${orgDef.code}) not found — skipping its alert rules.`);
    }
    if (orgs.length === 0) {
      this.logError("No organizations found. Run OrganizationsSeed first.");
      return;
    }

    const tableCheck = await dataSource.query(`
      SELECT EXISTS (
        SELECT FROM "information_schema"."tables"
        WHERE "table_schema" = 'public' AND "table_name" = 'alert_rules'
      )
    `);

    if (!tableCheck[0].exists) {
      this.logError("alert_rules table does not exist. Run migrations first.");
      return;
    }

    const superAdmin = await this.findRecord<{ id: string }>(
      dataSource,
      "users",
      { email: BRAND_IDENTITY.superAdminEmail },
    );

    if (!superAdmin) {
      this.logError("Super admin user not found. Run DefaultUsersSeed first.");
      return;
    }

    // Default rule set = the TFO-Uptime rule templates (uptime monitors, SSL/TLS
    // certificates and status pages). Condition-based; evaluated by
    // AlertEvaluationScheduler against uptime_checks / status pages.
    const alertRules = getAllRules().map((tpl) => ({
      name: tpl.name,
      description: tpl.description,
      query_string: null as string | null,
      for_duration: tpl.forDuration,
      severity: tpl.severity,
      labels: JSON.stringify(tpl.labels),
      annotations: JSON.stringify(tpl.annotations),
      enabled: tpl.enabled,
      evaluation_interval: tpl.evaluationInterval,
      query_language: "condition",
      source_type: tpl.sourceType,
      query_target: tpl.sourceType === "status-page" ? "status-page" : "uptime",
      conditions: JSON.stringify(
        tpl.conditions.map((c) => ({
          metric: c.metric,
          aggregation: c.aggregation,
          operator: c.operator,
          threshold: c.threshold,
          duration: c.duration,
          labels: c.labels ?? {},
        })),
      ),
    }));

    let inserted = 0;
    let skipped = 0;
    for (const orgEntry of orgs) {
    const organizationId = orgEntry.organizationId;
    for (const rule of alertRules) {
      const existing = await this.findRecord<{ id: string }>(
        dataSource,
        "alert_rules",
        { organization_id: organizationId, name: rule.name },
      );

      // Skip-if-exists: NEVER delete/re-create rules. If the user deleted a
      // rule from the UI, a later seed run must NOT resurrect it. Only insert
      // when no rule with this name exists for the org.
      if (existing) {
        skipped++;
        continue;
      }

      await dataSource.query(
        `INSERT INTO "alert_rules" (
          "id", "name", "description", "query_string", "for_duration", "severity",
          "labels", "annotations", "enabled", "evaluation_interval", "query_language",
          "source_type", "query_target", "conditions", "organization_id", "created_by"
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
        [
          uuidv4(),
          rule.name,
          rule.description,
          rule.query_string,
          rule.for_duration,
          rule.severity,
          rule.labels,
          rule.annotations,
          rule.enabled,
          rule.evaluation_interval,
          rule.query_language,
          rule.source_type,
          (rule as any).query_target || null,
          (rule as any).conditions ?? "[]",
          organizationId,
          superAdmin.id,
        ],
      );

      this.logSuccess(`Created alert rule: ${rule.name}`);
      inserted++;
    }

    } // end org loop

        this.log(`Alert rules seeded: ${inserted} created, ${skipped} already present (skipped — user deletions respected)`);
  }
}
