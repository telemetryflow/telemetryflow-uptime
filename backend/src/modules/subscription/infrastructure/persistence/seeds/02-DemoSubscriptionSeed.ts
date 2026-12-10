/**
 * Subscription Seed: Demo Subscriptions, Usage & Invoices
 * Order: 02 (depends on DefaultPlansSeed + IAM OrganizationsSeed)
 *
 * Seeds a subscription for each organization with differentiated plan tiers:
 *   TELEMETRIDATA  → Professional
 *   TELEMETRYFLOW → Starter
 *
 * Each org gets usage metrics and 3 monthly invoices.
 */

import { DataSource } from "typeorm";
import { randomUUID } from "crypto";
import { BaseSeed } from "../../../../../database/shared/BaseSeed";

interface OrgSubscriptionConfig {
  code: string;
  label: string;
  planType: string;
  billingCycle: "monthly" | "yearly";
}

export class DemoSubscriptionSeed extends BaseSeed {
  name = "DemoSubscriptionSeed";
  moduleName = "subscription";
  order = 2;
  dependencies = ["DefaultPlansSeed"];

  async run(dataSource: DataSource): Promise<void> {
    this.log("Seeding demo subscription data for all organizations...");

    for (const table of ["subscriptions", "subscription_usage", "invoices"]) {
      const check = await dataSource.query(`
        SELECT EXISTS (
          SELECT FROM "information_schema"."tables"
          WHERE "table_schema" = 'public' AND "table_name" = '${table}'
        )
      `);
      if (!check[0].exists) {
        this.logError(`${table} table does not exist. Run migrations first.`);
        return;
      }
    }

    const orgConfigs: OrgSubscriptionConfig[] = [
      { code: "TELEMETRIDATA",  label: "telemetryflow", planType: "professional", billingCycle: "monthly" },
      { code: "TELEMETRYFLOW", label: "telemetryflow", planType: "starter",      billingCycle: "monthly" },
    ];

    const planPriceMap: Record<string, Record<string, number>> = {
      enterprise:   { monthly: 20000000, yearly: 200000000 },
      professional: { monthly: 19900,    yearly: 199000    },
      starter:      { monthly: 4900,     yearly: 49000     },
      free:         { monthly: 0,        yearly: 0         },
    };

    const now = new Date();

    for (const config of orgConfigs) {
      const org = await this.findRecord<{ organization_id: string }>(
        dataSource,
        "organizations",
        { code: config.code },
      );
      if (!org) {
        this.logError(`${config.code} organization not found, skipping.`);
        continue;
      }
      const orgId = org.organization_id;

      const plan = await this.findRecord<{ id: string }>(dataSource, "plans", {
        type: config.planType,
      });
      if (!plan) {
        this.logError(`${config.planType} plan not found. Run DefaultPlansSeed first.`);
        continue;
      }

      let periodStart: Date;
      let periodEnd: Date;

      if (config.billingCycle === "yearly") {
        periodStart = new Date(now.getFullYear(), 0, 1);
        periodEnd   = new Date(now.getFullYear() + 1, 0, 1);
      } else {
        periodStart = new Date(now.getFullYear(), now.getMonth(), 1);
        periodEnd   = new Date(now.getFullYear(), now.getMonth() + 1, 1);
      }

      const subscriptionId = randomUUID();
      const wasSubInserted = await this.insertIfNotExists(
        dataSource,
        "subscriptions",
        {
          id:                   subscriptionId,
          organization_id:      orgId,
          plan_id:              plan.id,
          plan_type:            config.planType,
          status:               "active",
          billing_cycle:        config.billingCycle,
          current_period_start: periodStart.toISOString(),
          current_period_end:   periodEnd.toISOString(),
          cancel_at_period_end: false,
          quantity:             1,
          metadata:             JSON.stringify({ source: "seed", demo: true }),
        },
        "organization_id",
      );

      if (wasSubInserted) {
        this.logSuccess(
          `[${config.code}] Created subscription (${config.planType}, ${config.billingCycle})`,
        );
      } else {
        this.logSkip(`[${config.code}] Subscription already exists`);
      }

      const sub = await this.findRecord<{ id: string }>(
        dataSource,
        "subscriptions",
        { organization_id: orgId },
      );
      if (!sub) {
        this.logError(`[${config.code}] Could not find subscription after insert.`);
        continue;
      }

      const usageMetrics = this.buildUsageMetrics(config.planType);

      const wasUsageInserted = await this.insertIfNotExists(
        dataSource,
        "subscription_usage",
        {
          id:              randomUUID(),
          organization_id: orgId,
          subscription_id: sub.id,
          period_start:    periodStart.toISOString(),
          period_end:      periodEnd.toISOString(),
          metrics:         JSON.stringify(usageMetrics),
          last_updated:    now.toISOString(),
        },
        ["organization_id", "period_start"],
      );

      if (wasUsageInserted) {
        this.logSuccess(`[${config.code}] Created usage record for current period`);
      } else {
        this.logSkip(`[${config.code}] Usage record already exists for current period`);
      }

      const unitPrice =
        planPriceMap[config.planType]?.[config.billingCycle] ?? 0;

      let invoicesInserted = 0;

      for (let i = 0; i < 3; i++) {
        let invPeriodStart: Date;
        let invPeriodEnd:   Date;
        let invoiceNumber:  string;

        if (config.billingCycle === "yearly") {
          invPeriodStart = new Date(now.getFullYear() - (2 - i), 0, 1);
          invPeriodEnd   = new Date(now.getFullYear() - (1 - i), 0, 1);
          invoiceNumber  = `INV-${invPeriodStart.getFullYear()}-${config.code}-ANNUAL`;
        } else {
          invPeriodStart = new Date(now.getFullYear(), now.getMonth() - (2 - i), 1);
          invPeriodEnd   = new Date(now.getFullYear(), now.getMonth() - (1 - i), 1);
          invoiceNumber  = `INV-${invPeriodStart.getFullYear()}-${String(invPeriodStart.getMonth() + 1).padStart(2, "0")}-${config.code}`;
        }

        const dueDate = new Date(invPeriodEnd);
        dueDate.setDate(dueDate.getDate() + 15);

        const isPaid = i < 2;
        const status = isPaid ? "paid" : "open";

        const wasInvInserted = await this.insertIfNotExists(
          dataSource,
          "invoices",
          {
            id:              randomUUID(),
            organization_id: orgId,
            subscription_id: sub.id,
            invoice_number:  invoiceNumber,
            status,
            currency:        "USD",
            subtotal:        unitPrice,
            tax:             0,
            tax_rate:        0,
            discount:        0,
            total:           unitPrice,
            amount_paid:     isPaid ? unitPrice : 0,
            amount_due:      isPaid ? 0 : unitPrice,
            line_items: JSON.stringify([
              {
                id:          randomUUID(),
                description: `TelemetryFlow ${this.capitalize(config.planType)} Plan - ${this.capitalize(config.billingCycle)}`,
                quantity:    1,
                unitAmount:  unitPrice,
                amount:      unitPrice,
              },
            ]),
            period_start: invPeriodStart.toISOString(),
            period_end:   invPeriodEnd.toISOString(),
            due_date:     dueDate.toISOString(),
            paid_at: isPaid
              ? new Date(invPeriodEnd.getTime() + 2 * 24 * 60 * 60 * 1000).toISOString()
              : null,
            notes:    isPaid ? null : "Current billing period",
            metadata: JSON.stringify({ source: "seed" }),
          },
          "invoice_number",
        );

        if (wasInvInserted) {
          this.logSuccess(`[${config.code}] Created invoice: ${invoiceNumber} (${status})`);
          invoicesInserted++;
        } else {
          this.logSkip(`[${config.code}] Invoice exists: ${invoiceNumber}`);
        }
      }

      this.log(
        `[${config.code}] Invoices: ${invoicesInserted} created, ${3 - invoicesInserted} skipped`,
      );
    }

    this.log(`Subscriptions seeded for all ${orgConfigs.length} organizations`);
  }

  private buildUsageMetrics(planType: string): Record<string, number> {
    const scale: Record<string, number> = {
      enterprise:   10,
      professional: 4,
      starter:      1,
      free:         0.2,
    };
    const s = scale[planType] ?? 1;

    return {
      log_ingestion_gb:    parseFloat((4.2 * s).toFixed(2)),
      metric_data_points:  Math.floor(456789 * s),
      trace_spans:         Math.floor(34567  * s),
      api_calls:           Math.floor(12345  * s),
      users:               Math.floor(3      * s),
      dashboards:          Math.floor(5      * s),
      alert_rules:         Math.floor(8      * s),
      api_keys:            Math.floor(2      * s),
    };
  }

  private capitalize(s: string): string {
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
}
