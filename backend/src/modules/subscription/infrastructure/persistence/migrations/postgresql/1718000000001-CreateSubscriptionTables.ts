import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Subscription Migration: Create Subscription Tables
 * Timestamp: 1718000000001 (Subscription module range)
 *
 * Creates tables for:
 * - plans: Subscription plans with features and pricing
 * - subscriptions: Organization subscriptions to plans
 * - subscription_usage: Usage tracking per billing period
 * - subscription_usage_snapshots: Historical usage snapshots
 * - invoices: Billing invoices
 */
export class CreateSubscriptionTables1718000000001 implements MigrationInterface {
  name = "CreateSubscriptionTables1718000000001";

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create plan_type enum
    await queryRunner.query(`
      CREATE TYPE plan_type AS ENUM ('free', 'starter', 'professional', 'enterprise', 'custom')
    `);

    // Create billing_cycle enum
    await queryRunner.query(`
      CREATE TYPE billing_cycle AS ENUM ('monthly', 'yearly')
    `);

    // Create subscription_status enum
    await queryRunner.query(`
      CREATE TYPE subscription_status AS ENUM ('active', 'trialing', 'past_due', 'canceled', 'unpaid', 'paused')
    `);

    // Create invoice_status enum
    await queryRunner.query(`
      CREATE TYPE invoice_status AS ENUM ('draft', 'open', 'paid', 'void', 'uncollectible')
    `);

    // Create plans table
    await queryRunner.query(`
      CREATE TABLE plans (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        name VARCHAR(100) NOT NULL,
        type plan_type NOT NULL UNIQUE,
        description TEXT,
        features JSONB DEFAULT '[]',
        pricing JSONB DEFAULT '[]',
        is_active BOOLEAN DEFAULT TRUE,
        is_default BOOLEAN DEFAULT FALSE,
        sort_order INTEGER DEFAULT 0,
        trial_days INTEGER DEFAULT 0,
        metadata JSONB,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await queryRunner.query(
      `CREATE INDEX idx_plans_is_active ON plans(is_active)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_plans_is_default ON plans(is_default)`,
    );

    // Create subscriptions table
    await queryRunner.query(`
      CREATE TABLE subscriptions (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        organization_id UUID NOT NULL UNIQUE,
        plan_id UUID NOT NULL REFERENCES plans(id),
        plan_type plan_type NOT NULL,
        status subscription_status DEFAULT 'active',
        billing_cycle billing_cycle NOT NULL,
        current_period_start TIMESTAMP WITH TIME ZONE NOT NULL,
        current_period_end TIMESTAMP WITH TIME ZONE NOT NULL,
        trial_start TIMESTAMP WITH TIME ZONE,
        trial_end TIMESTAMP WITH TIME ZONE,
        canceled_at TIMESTAMP WITH TIME ZONE,
        cancel_at_period_end BOOLEAN DEFAULT FALSE,
        paused_at TIMESTAMP WITH TIME ZONE,
        resume_at TIMESTAMP WITH TIME ZONE,
        quantity INTEGER DEFAULT 1,
        stripe_subscription_id VARCHAR(255),
        stripe_customer_id VARCHAR(255),
        metadata JSONB,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await queryRunner.query(
      `CREATE INDEX idx_subscriptions_plan_id ON subscriptions(plan_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_subscriptions_status ON subscriptions(status)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_subscriptions_stripe_subscription_id ON subscriptions(stripe_subscription_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_subscriptions_current_period_end ON subscriptions(current_period_end)`,
    );

    // Create subscription_usage table
    await queryRunner.query(`
      CREATE TABLE subscription_usage (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        organization_id UUID NOT NULL,
        subscription_id UUID NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
        period_start TIMESTAMP WITH TIME ZONE NOT NULL,
        period_end TIMESTAMP WITH TIME ZONE NOT NULL,
        metrics JSONB DEFAULT '{}',
        last_updated TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await queryRunner.query(
      `CREATE INDEX idx_usage_organization_id ON subscription_usage(organization_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_usage_subscription_id ON subscription_usage(subscription_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_usage_org_period ON subscription_usage(organization_id, period_start, period_end)`,
    );

    // Create subscription_usage_snapshots table
    await queryRunner.query(`
      CREATE TABLE subscription_usage_snapshots (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        organization_id UUID NOT NULL,
        subscription_id UUID NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
        period_start TIMESTAMP WITH TIME ZONE NOT NULL,
        period_end TIMESTAMP WITH TIME ZONE NOT NULL,
        metrics JSONB DEFAULT '{}',
        snapshot_at TIMESTAMP WITH TIME ZONE NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await queryRunner.query(
      `CREATE INDEX idx_usage_snapshots_organization_id ON subscription_usage_snapshots(organization_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_usage_snapshots_subscription_id ON subscription_usage_snapshots(subscription_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_usage_snapshots_snapshot_at ON subscription_usage_snapshots(snapshot_at)`,
    );

    // Create invoices table
    await queryRunner.query(`
      CREATE TABLE invoices (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        organization_id UUID NOT NULL,
        subscription_id UUID NOT NULL REFERENCES subscriptions(id),
        invoice_number VARCHAR(50) NOT NULL UNIQUE,
        status invoice_status DEFAULT 'draft',
        currency VARCHAR(3) DEFAULT 'USD',
        subtotal INTEGER DEFAULT 0,
        tax INTEGER DEFAULT 0,
        tax_rate DECIMAL(5, 2) DEFAULT 0,
        discount INTEGER DEFAULT 0,
        total INTEGER DEFAULT 0,
        amount_paid INTEGER DEFAULT 0,
        amount_due INTEGER DEFAULT 0,
        line_items JSONB DEFAULT '[]',
        period_start TIMESTAMP WITH TIME ZONE NOT NULL,
        period_end TIMESTAMP WITH TIME ZONE NOT NULL,
        due_date TIMESTAMP WITH TIME ZONE NOT NULL,
        paid_at TIMESTAMP WITH TIME ZONE,
        voided_at TIMESTAMP WITH TIME ZONE,
        stripe_invoice_id VARCHAR(255),
        stripe_payment_intent_id VARCHAR(255),
        hosted_invoice_url TEXT,
        pdf_url TEXT,
        notes TEXT,
        metadata JSONB,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await queryRunner.query(
      `CREATE INDEX idx_invoices_organization_id ON invoices(organization_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_invoices_subscription_id ON invoices(subscription_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_invoices_status ON invoices(status)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_invoices_stripe_invoice_id ON invoices(stripe_invoice_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_invoices_due_date ON invoices(due_date)`,
    );

    // Create update timestamp trigger function if not exists
    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION update_subscription_timestamp()
      RETURNS TRIGGER AS $$
      BEGIN
        NEW.updated_at = CURRENT_TIMESTAMP;
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql
    `);

    // Add update triggers
    await queryRunner.query(`
      CREATE TRIGGER trigger_plans_updated_at
      BEFORE UPDATE ON plans
      FOR EACH ROW EXECUTE FUNCTION update_subscription_timestamp()
    `);

    await queryRunner.query(`
      CREATE TRIGGER trigger_subscriptions_updated_at
      BEFORE UPDATE ON subscriptions
      FOR EACH ROW EXECUTE FUNCTION update_subscription_timestamp()
    `);

    await queryRunner.query(`
      CREATE TRIGGER trigger_invoices_updated_at
      BEFORE UPDATE ON invoices
      FOR EACH ROW EXECUTE FUNCTION update_subscription_timestamp()
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop triggers
    await queryRunner.query(
      `DROP TRIGGER IF EXISTS trigger_invoices_updated_at ON invoices`,
    );
    await queryRunner.query(
      `DROP TRIGGER IF EXISTS trigger_subscriptions_updated_at ON subscriptions`,
    );
    await queryRunner.query(
      `DROP TRIGGER IF EXISTS trigger_plans_updated_at ON plans`,
    );
    await queryRunner.query(
      `DROP FUNCTION IF EXISTS update_subscription_timestamp()`,
    );

    // Drop tables
    await queryRunner.query(`DROP TABLE IF EXISTS invoices`);
    await queryRunner.query(
      `DROP TABLE IF EXISTS subscription_usage_snapshots`,
    );
    await queryRunner.query(`DROP TABLE IF EXISTS subscription_usage`);
    await queryRunner.query(`DROP TABLE IF EXISTS subscriptions`);
    await queryRunner.query(`DROP TABLE IF EXISTS plans`);

    // Drop enums
    await queryRunner.query(`DROP TYPE IF EXISTS invoice_status`);
    await queryRunner.query(`DROP TYPE IF EXISTS subscription_status`);
    await queryRunner.query(`DROP TYPE IF EXISTS billing_cycle`);
    await queryRunner.query(`DROP TYPE IF EXISTS plan_type`);
  }
}
