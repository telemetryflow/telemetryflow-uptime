import { DataSource } from "typeorm";
import { BaseSeed } from "@/database/shared/BaseSeed";
import {
  SEED_ORGANIZATIONS,
  BRAND_IDENTITY,
} from "../../../../../database/shared/SeedTenancy";
import { v4 as uuidv4 } from "uuid";

/**
 * Alerting Seed 3 — Alert Instances
 *
 * Sample firing instances for mock/demo mode only.
 * Skipped when TELEMETRYFLOW_USE_MOCK=false.
 */
export class AlertInstancesSeed extends BaseSeed {
  name = "AlertInstancesSeed";
  moduleName = "alerting";
  order = 3;
  dependencies = ["AlertRulesSeed"];

  async run(dataSource: DataSource): Promise<void> {
    const useMock = process.env.TELEMETRYFLOW_USE_MOCK;
    if (useMock === "false") {
      this.log("TELEMETRYFLOW_USE_MOCK=false — skipping alert instances seed.");
      return;
    }

    this.log("Seeding alert instances...");

    // Every organization gets its alert instances (SeedTenancy driven)
    const orgs: Array<{ code: string; organizationId: string }> = [];
    for (const orgDef of SEED_ORGANIZATIONS) {
      const org = await this.findRecord<{ organization_id: string }>(
        dataSource, "organizations", { code: orgDef.code },
      );
      if (org) orgs.push({ code: orgDef.code, organizationId: org.organization_id });
    }
    if (orgs.length === 0) {
      this.logError("No organizations found. Run OrganizationsSeed first.");
      return;
    }

    const tableCheck = await dataSource.query(`
      SELECT EXISTS (
        SELECT FROM "information_schema"."tables"
        WHERE "table_schema" = 'public' AND "table_name" = 'alert_instances'
      )
    `);

    if (!tableCheck[0].exists) {
      this.logError("alert_instances table does not exist. Run migrations first.");
      return;
    }

    let inserted = 0;
    let totalInstances = 0;
    for (const orgEntry of orgs) {
    const organizationId = orgEntry.organizationId;

    const monitorDownRule = await this.findRecord<{ id: string; severity: string }>(
      dataSource,
      "alert_rules",
      { organization_id: organizationId, name: "Monitor Down" },
    );
    const responseTimeRule = await this.findRecord<{ id: string; severity: string }>(
      dataSource,
      "alert_rules",
      { organization_id: organizationId, name: "High Response Time" },
    );
    const sslExpiry30Rule = await this.findRecord<{ id: string; severity: string }>(
      dataSource,
      "alert_rules",
      { organization_id: organizationId, name: "SSL Certificate Expiring in 30 Days" },
    );

    if (!monitorDownRule && !responseTimeRule && !sslExpiry30Rule) {
      this.logError(`No alert rules found for ${orgEntry.code}. Run AlertRulesSeed first.`);
      continue;
    }

    const now = new Date();
    const instances = [
      {
        alert_rule_id: monitorDownRule?.id,
        severity: "critical",
        status: "firing",
        title: "Monitor Down: Checkout API",
        description: "The latest check of monitor 'Checkout API' failed (HTTP 503)",
        current_value: 1,
        threshold: 0,
        labels: JSON.stringify({ monitor: "Checkout API", monitor_type: "https" }),
        annotations: JSON.stringify({
          summary: "Monitor Checkout API is down",
        }),
        fingerprint: `${monitorDownRule?.id}:monitor=checkout-api`,
        starts_at: new Date(now.getTime() - 10 * 60 * 1000), // 10m ago
      },
      {
        alert_rule_id: responseTimeRule?.id,
        severity: "warning",
        status: "firing",
        title: "High Response Time: Marketing Website",
        description: "Average response time of 'Marketing Website' is 1480 ms (threshold 1000 ms)",
        current_value: 1480,
        threshold: 1000,
        labels: JSON.stringify({ monitor: "Marketing Website", monitor_type: "https" }),
        annotations: JSON.stringify({
          summary: "Slow responses on Marketing Website",
        }),
        fingerprint: `${responseTimeRule?.id}:monitor=marketing-website`,
        starts_at: new Date(now.getTime() - 25 * 60 * 1000), // 25m ago
      },
      {
        alert_rule_id: sslExpiry30Rule?.id,
        severity: "warning",
        status: "firing",
        title: "SSL Certificate Expiring in 22 Days",
        description:
          "The SSL certificate for 'Marketing Website' will expire in 22 days. " +
          "Renew before the 7-day critical threshold is reached.",
        current_value: 22,
        threshold: 30,
        labels: JSON.stringify({
          monitor: "Marketing Website",
          monitor_type: "https",
          type: "ssl-expiry",
        }),
        annotations: JSON.stringify({
          summary: "SSL certificate for Marketing Website expires in 22 days",
        }),
        fingerprint: `${sslExpiry30Rule?.id}:monitor=marketing-website,type=ssl-expiry`,
        starts_at: new Date(now.getTime() - 2 * 60 * 60 * 1000), // 2h ago
      },
    ];

    totalInstances += instances.length;
    for (const inst of instances) {
      if (!inst.alert_rule_id) {
        this.logSkip(`Skipping instance "${inst.title}" — alert rule not found`);
        continue;
      }

      const existing = await this.findRecord(
        dataSource,
        "alert_instances",
        { fingerprint: inst.fingerprint },
      );

      if (existing) {
        // Backfill value history on demo rows created before this seed populated
        // it, so the Metric Trend chart (widget ALR10009) renders on already-
        // deployed environments after a re-seed. Idempotent: only touches rows
        // whose history is still empty/single-point.
        await dataSource.query(
          `UPDATE "alert_instances"
              SET "value_history" = $1::jsonb
            WHERE "fingerprint" = $2
              AND COALESCE(jsonb_array_length("value_history"), 0) <= 1`,
          [
            JSON.stringify(
              this.buildValueHistory(
                inst.starts_at,
                now,
                inst.current_value,
                inst.threshold,
              ),
            ),
            inst.fingerprint,
          ],
        );
        this.logSkip(`Alert instance exists: ${inst.title} (value history backfilled if empty)`);
        continue;
      }

      const record: Record<string, unknown> = {
        id: uuidv4(),
        alert_rule_id: inst.alert_rule_id,
        organization_id: organizationId,
        status: inst.status,
        severity: inst.severity,
        title: inst.title,
        description: inst.description,
        current_value: inst.current_value,
        threshold: inst.threshold,
        // Per-evaluation history so the Metric Trend chart (widget ALR10009)
        // renders a real trend instead of its empty state. A live-firing
        // instance accumulates these via AlertInstance.updateValue on each
        // evaluation; seeded demo instances need them pre-populated.
        value_history: JSON.stringify(
          this.buildValueHistory(
            inst.starts_at,
            now,
            inst.current_value,
            inst.threshold,
          ),
        ),
        labels: inst.labels,
        annotations: inst.annotations,
        fingerprint: inst.fingerprint,
        starts_at: inst.starts_at,
        notifications_sent: "[]",
      };

      if ((inst as any).ends_at) record.ends_at = (inst as any).ends_at;
      if ((inst as any).resolved_at) record.resolved_at = (inst as any).resolved_at;
      if ((inst as any).resolved_by) record.resolved_by = (inst as any).resolved_by;

      const wasInserted = await this.insertIfNotExists(
        dataSource,
        "alert_instances",
        record,
        "fingerprint",
      );

      if (wasInserted) {
        this.logSuccess(`Created alert instance: ${inst.title} [${inst.severity}/${inst.status}]`);
        inserted++;
      } else {
        this.logSkip(`Alert instance exists: ${inst.title}`);
      }
    }

    } // end org loop

    this.log(`Alert instances seeded: ${inserted} created, ${totalInstances - inserted} skipped`);
  }

  /**
   * Build a deterministic ~24-point rising value history from startsAt→now so
   * the alert-detail Metric Trend chart (widget ALR10009, which needs >1 point
   * and refuses to fabricate a ramp from a single value) renders a real line
   * for seeded demo instances. Mirrors the frontend mock ramp: climb from a
   * base below the threshold and stay above it (firing). Shape matches the
   * AlertInstance value_history column ({ ts: ISO-8601, value }).
   */
  private buildValueHistory(
    startsAt: Date,
    now: Date,
    currentValue: number,
    threshold: number,
  ): Array<{ ts: string; value: number }> {
    const POINTS = 24;
    const start = startsAt.getTime();
    const span = Math.max(now.getTime() - start, POINTS * 60_000);
    const step = span / (POINTS - 1);
    const peak = currentValue;
    const thr = threshold || peak * 0.8;
    const base = Math.min(thr, peak) * 0.72;
    const amp = peak - base;
    const out: Array<{ ts: string; value: number }> = [];
    for (let i = 0; i < POINTS; i++) {
      const p = i / (POINTS - 1); // 0..1 across the window
      const v = base + amp * Math.min(p / 0.7, 1); // climb and hold above threshold
      const wobble = Math.sin(i * 1.3) * amp * 0.04; // gentle deterministic jitter
      out.push({
        ts: new Date(start + i * step).toISOString(),
        value: Math.round(Math.max(v + wobble, 0) * 100) / 100,
      });
    }
    return out;
  }
}
