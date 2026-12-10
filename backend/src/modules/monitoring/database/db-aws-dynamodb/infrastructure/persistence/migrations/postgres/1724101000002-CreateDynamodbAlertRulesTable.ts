import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateDynamodbAlertRulesTable1724101000002 implements MigrationInterface {
  name = 'CreateDynamodbAlertRulesTable1724101000002';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS db_dynamodb_alert_rules (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        name VARCHAR(255) NOT NULL,
        description TEXT,
        table_id UUID NOT NULL,
        rule_type VARCHAR(50) NOT NULL,
        metric_name VARCHAR(255) NOT NULL,
        operator VARCHAR(20) NOT NULL DEFAULT 'gt',
        threshold DOUBLE PRECISION NOT NULL,
        duration_seconds INTEGER NOT NULL DEFAULT 300,
        state VARCHAR(20) NOT NULL DEFAULT 'OK',
        last_evaluated_at TIMESTAMPTZ,
        last_triggered_at TIMESTAMPTZ,
        evaluation_count INTEGER DEFAULT 0,
        trigger_count INTEGER DEFAULT 0,
        enabled BOOLEAN DEFAULT TRUE,
        severity VARCHAR(20) DEFAULT 'warning',
        notification_channels JSONB DEFAULT '[]',
        labels JSONB DEFAULT '{}',
        annotations JSONB DEFAULT '{}',
        organization_id UUID NOT NULL,
        workspace_id UUID,
        tenant_id UUID,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        deleted_at TIMESTAMPTZ,

        CONSTRAINT fk_dynamodb_alert_rules_table
          FOREIGN KEY (table_id)
          REFERENCES db_dynamodb_tables(id)
          ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_dynamodb_alert_rules_org_workspace ON db_dynamodb_alert_rules(organization_id, workspace_id)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_dynamodb_alert_rules_table ON db_dynamodb_alert_rules(table_id)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_dynamodb_alert_rules_state ON db_dynamodb_alert_rules(state) WHERE enabled = TRUE AND deleted_at IS NULL`);

    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION update_db_dynamodb_alert_rules_timestamp()
      RETURNS TRIGGER AS $$
      BEGIN
        NEW.updated_at = CURRENT_TIMESTAMP;
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql
    `);

    await queryRunner.query(`
      CREATE TRIGGER trigger_db_dynamodb_alert_rules_updated_at
      BEFORE UPDATE ON db_dynamodb_alert_rules
      FOR EACH ROW EXECUTE FUNCTION update_db_dynamodb_alert_rules_timestamp()
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TRIGGER IF EXISTS trigger_db_dynamodb_alert_rules_updated_at ON db_dynamodb_alert_rules`);
    await queryRunner.query(`DROP FUNCTION IF EXISTS update_db_dynamodb_alert_rules_timestamp()`);
    await queryRunner.query(`DROP TABLE IF EXISTS db_dynamodb_alert_rules`);
  }
}
