import { MigrationInterface, QueryRunner } from "typeorm";
import { DEFAULT_PLAN_FEATURES } from "../../../../domain/aggregates/Plan";

/**
 * Subscription Seed: Default Plans
 * Creates the default subscription plans
 */
export class SeedDefaultPlans1718000000001 implements MigrationInterface {
  name = "SeedDefaultPlans1718000000001";

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Free Plan
    await queryRunner.query(`
      INSERT INTO plans (name, type, description, features, pricing, is_active, is_default, sort_order, trial_days)
      VALUES (
        'Free',
        'free',
        'Perfect for getting started with basic observability',
        '${JSON.stringify(DEFAULT_PLAN_FEATURES.free)}',
        '${JSON.stringify([
          { billingCycle: "monthly", amount: 0, currency: "USD" },
          { billingCycle: "yearly", amount: 0, currency: "USD" },
        ])}',
        true,
        true,
        1,
        0
      )
    `);

    // Starter Plan
    await queryRunner.query(`
      INSERT INTO plans (name, type, description, features, pricing, is_active, is_default, sort_order, trial_days)
      VALUES (
        'Starter',
        'starter',
        'For small teams getting serious about observability',
        '${JSON.stringify(DEFAULT_PLAN_FEATURES.starter)}',
        '${JSON.stringify([
          { billingCycle: "monthly", amount: 4900, currency: "USD" },
          {
            billingCycle: "yearly",
            amount: 49000,
            currency: "USD",
            discountPercent: 17,
          },
        ])}',
        true,
        false,
        2,
        14
      )
    `);

    // Professional Plan
    await queryRunner.query(`
      INSERT INTO plans (name, type, description, features, pricing, is_active, is_default, sort_order, trial_days)
      VALUES (
        'Professional',
        'professional',
        'For growing teams needing advanced features',
        '${JSON.stringify(DEFAULT_PLAN_FEATURES.professional)}',
        '${JSON.stringify([
          { billingCycle: "monthly", amount: 19900, currency: "USD" },
          {
            billingCycle: "yearly",
            amount: 199000,
            currency: "USD",
            discountPercent: 17,
          },
        ])}',
        true,
        false,
        3,
        14
      )
    `);

    // Enterprise Plan
    await queryRunner.query(`
      INSERT INTO plans (name, type, description, features, pricing, is_active, is_default, sort_order, trial_days)
      VALUES (
        'Enterprise',
        'enterprise',
        'For large organizations with custom requirements',
        '${JSON.stringify(DEFAULT_PLAN_FEATURES.enterprise)}',
        '${JSON.stringify([
          { billingCycle: "monthly", amount: 0, currency: "USD" },
          { billingCycle: "yearly", amount: 0, currency: "USD" },
        ])}',
        true,
        false,
        4,
        30
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DELETE FROM plans WHERE type IN ('free', 'starter', 'professional', 'enterprise')`,
    );
  }
}
