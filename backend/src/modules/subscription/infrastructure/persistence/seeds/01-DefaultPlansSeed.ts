/**
 * Subscription Seed: Default Plans
 * Order: 01 (no dependencies — plans are standalone config)
 *
 * Seeds the 4 default subscription plans:
 *   Free, Starter, Professional, Enterprise
 *
 * Uses UPSERT to ensure plans always reflect the latest config,
 * even if previously inserted with stale/partial data.
 */

import { DataSource } from "typeorm";
import { randomUUID } from "crypto";
import { BaseSeed } from "../../../../../database/shared/BaseSeed";
import { DEFAULT_PLAN_FEATURES } from "../../../domain/aggregates/Plan";

export class DefaultPlansSeed extends BaseSeed {
  name = "DefaultPlansSeed";
  moduleName = "subscription";
  order = 1;
  dependencies = [];

  async run(dataSource: DataSource): Promise<void> {
    this.log("Seeding default subscription plans...");

    // Check if plans table exists
    const tableCheck = await dataSource.query(`
      SELECT EXISTS (
        SELECT FROM "information_schema"."tables"
        WHERE "table_schema" = 'public' AND "table_name" = 'plans'
      )
    `);

    if (!tableCheck[0].exists) {
      this.logError("plans table does not exist. Run migrations first.");
      return;
    }

    // ── Ensure plan_type enum has all required values ────────────────
    // The PostgreSQL enum may have been created before 'enterprise'/'custom'
    // were added. ALTER TYPE ... ADD VALUE is idempotent with IF NOT EXISTS.
    const requiredEnumValues = ["free", "starter", "professional", "enterprise", "custom"];
    // Find the actual enum type name used by the 'type' column
    const enumTypeResult = await dataSource.query(`
      SELECT udt_name FROM information_schema.columns
      WHERE table_name = 'plans' AND column_name = 'type'
    `);
    if (enumTypeResult.length > 0) {
      const enumTypeName = enumTypeResult[0].udt_name;
      this.log(`plan type enum: ${enumTypeName}`);

      // Get existing enum values
      const existingValues = await dataSource.query(
        `SELECT enumlabel FROM pg_enum
         JOIN pg_type ON pg_enum.enumtypid = pg_type.oid
         WHERE pg_type.typname = $1`,
        [enumTypeName],
      );
      const existingLabels = new Set(existingValues.map((r: any) => r.enumlabel));
      this.log(`Existing enum values: ${[...existingLabels].join(", ")}`);

      for (const val of requiredEnumValues) {
        if (!existingLabels.has(val)) {
          try {
            await dataSource.query(
              `ALTER TYPE "${enumTypeName}" ADD VALUE '${val}'`,
            );
            this.logSuccess(`Added '${val}' to ${enumTypeName} enum`);
          } catch (err) {
            this.logError(`Failed to add '${val}' to enum`, err);
          }
        }
      }
    }

    const plans = [
      {
        name: "Free",
        type: "free",
        description: "Perfect for getting started with basic observability",
        features: JSON.stringify(DEFAULT_PLAN_FEATURES.free),
        pricing: JSON.stringify([
          { billingCycle: "monthly", amount: 0, currency: "USD" },
          { billingCycle: "yearly", amount: 0, currency: "USD" },
        ]),
        is_active: true,
        is_default: true,
        sort_order: 1,
        trial_days: 0,
      },
      {
        name: "Starter",
        type: "starter",
        description: "For small teams getting serious about observability",
        features: JSON.stringify(DEFAULT_PLAN_FEATURES.starter),
        pricing: JSON.stringify([
          { billingCycle: "monthly", amount: 4900, currency: "USD" },
          {
            billingCycle: "yearly",
            amount: 49000,
            currency: "USD",
            discountPercent: 17,
          },
        ]),
        is_active: true,
        is_default: false,
        sort_order: 2,
        trial_days: 14,
      },
      {
        name: "Professional",
        type: "professional",
        description: "For growing teams needing advanced features",
        features: JSON.stringify(DEFAULT_PLAN_FEATURES.professional),
        pricing: JSON.stringify([
          { billingCycle: "monthly", amount: 19900, currency: "USD" },
          {
            billingCycle: "yearly",
            amount: 199000,
            currency: "USD",
            discountPercent: 17,
          },
        ]),
        is_active: true,
        is_default: false,
        sort_order: 3,
        trial_days: 14,
      },
      {
        name: "Enterprise",
        type: "enterprise",
        description:
          "For large organizations requiring dedicated infrastructure, custom SLAs, and premium support with unlimited scale",
        features: JSON.stringify(DEFAULT_PLAN_FEATURES.enterprise),
        pricing: JSON.stringify([
          { billingCycle: "monthly", amount: 200000, currency: "USD" },
          {
            billingCycle: "yearly",
            amount: 2000000,
            currency: "USD",
            discountPercent: 17,
          },
        ]),
        is_active: true,
        is_default: false,
        sort_order: 4,
        trial_days: 30,
      },
    ];

    let upserted = 0;
    for (const plan of plans) {
      try {
        // Check if plan exists
        const existing = await this.findRecord<{ id: string }>(
          dataSource,
          "plans",
          { type: plan.type },
        );

        if (existing) {
          // Update existing plan with latest data
          await dataSource.query(
            `UPDATE "plans"
             SET "name" = $1, "description" = $2, "features" = $3, "pricing" = $4,
                 "is_active" = $5, "is_default" = $6, "sort_order" = $7,
                 "trial_days" = $8, "updated_at" = CURRENT_TIMESTAMP
             WHERE "type" = $9`,
            [
              plan.name,
              plan.description,
              plan.features,
              plan.pricing,
              plan.is_active,
              plan.is_default,
              plan.sort_order,
              plan.trial_days,
              plan.type,
            ],
          );
          this.logSuccess(`Updated plan: ${plan.name} (${plan.type})`);
        } else {
          // Insert new plan
          await dataSource.query(
            `INSERT INTO "plans"
               ("id", "name", "type", "description", "features", "pricing",
                "is_active", "is_default", "sort_order", "trial_days")
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
            [
              randomUUID(),
              plan.name,
              plan.type,
              plan.description,
              plan.features,
              plan.pricing,
              plan.is_active,
              plan.is_default,
              plan.sort_order,
              plan.trial_days,
            ],
          );
          this.logSuccess(`Created plan: ${plan.name} (${plan.type})`);
        }
        upserted++;
      } catch (error) {
        this.logError(`Failed to upsert plan: ${plan.name} (${plan.type})`, error);
      }
    }

    this.log(`Plans seeded: ${upserted}/${plans.length} upserted`);
  }
}
