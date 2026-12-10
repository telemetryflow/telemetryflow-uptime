import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Align the alert_rules CHECK constraints + column default with the TFO-Uptime
 * domain source of truth
 * (alerting/domain/value-objects/QueryDefinition.ts → AlertSourceType / QueryTarget,
 * surfaced as ALERT_SOURCE_TYPE_VALUES / QUERY_TARGET_VALUES and enforced by the
 * CreateAlertRule DTO).
 *
 * The constraints were inherited from the Platform era and never updated for the
 * Uptime extraction, so the default rule-library seed (uptime + status-page rules)
 * violated them:
 *
 *   Before:
 *     CHK_alert_rules_source_type  → ('prometheus','tfo-agent','tfo-collector','custom')
 *         → rejects 'uptime' / 'status-page'  (the seed failure: 23514 on "Monitor Down")
 *     CHK_alert_rules_query_target → (… 'uptime','kubernetes','vm','status_page')
 *         → has 'status_page' (underscore) but the domain/seed use 'status-page' (hyphen)
 *     source_type DEFAULT 'prometheus'  → no longer a permitted value
 *
 *   After (matches ALERT_SOURCE_TYPE_VALUES / QUERY_TARGET_VALUES):
 *     CHK_alert_rules_source_type  → ('uptime','status-page','custom')
 *     CHK_alert_rules_query_target → IS NULL OR ('uptime','status-page')
 *     source_type DEFAULT 'uptime'
 */
export class AlignAlertRulesSourceType1710000000016
  implements MigrationInterface
{
  name = "AlignAlertRulesSourceType1710000000016";

  async up(queryRunner: QueryRunner): Promise<void> {
    // The column default must itself be a valid value before the new CHECK applies.
    await queryRunner.query(
      `ALTER TABLE "alert_rules" ALTER COLUMN "source_type" SET DEFAULT 'uptime'`,
    );

    await queryRunner.query(
      `ALTER TABLE "alert_rules" DROP CONSTRAINT IF EXISTS "CHK_alert_rules_source_type"`,
    );
    await queryRunner.query(`
      ALTER TABLE "alert_rules"
      ADD CONSTRAINT "CHK_alert_rules_source_type"
      CHECK ("source_type" IN ('uptime', 'status-page', 'custom'))
    `);

    await queryRunner.query(
      `ALTER TABLE "alert_rules" DROP CONSTRAINT IF EXISTS "CHK_alert_rules_query_target"`,
    );
    await queryRunner.query(`
      ALTER TABLE "alert_rules"
      ADD CONSTRAINT "CHK_alert_rules_query_target"
      CHECK ("query_target" IS NULL OR "query_target" IN ('uptime', 'status-page'))
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    // Revert query_target to the pre-align (migration 012) allowed set.
    await queryRunner.query(
      `ALTER TABLE "alert_rules" DROP CONSTRAINT IF EXISTS "CHK_alert_rules_query_target"`,
    );
    await queryRunner.query(`
      ALTER TABLE "alert_rules"
      ADD CONSTRAINT "CHK_alert_rules_query_target"
      CHECK ("query_target" IS NULL OR "query_target" IN (
        'metrics', 'logs', 'traces', 'exemplars', 'correlations', 'agents',
        'uptime', 'kubernetes', 'vm', 'status_page'
      ))
    `);

    // Revert source_type to the original (migration 010) Platform-era allowed set.
    await queryRunner.query(
      `ALTER TABLE "alert_rules" DROP CONSTRAINT IF EXISTS "CHK_alert_rules_source_type"`,
    );
    await queryRunner.query(`
      ALTER TABLE "alert_rules"
      ADD CONSTRAINT "CHK_alert_rules_source_type"
      CHECK ("source_type" IN ('prometheus', 'tfo-agent', 'tfo-collector', 'custom'))
    `);

    await queryRunner.query(
      `ALTER TABLE "alert_rules" ALTER COLUMN "source_type" SET DEFAULT 'prometheus'`,
    );
  }
}
