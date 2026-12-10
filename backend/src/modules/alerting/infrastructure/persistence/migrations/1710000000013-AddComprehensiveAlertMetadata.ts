import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Add comprehensive alert metadata + snapshot columns to alert_rules and
 * alert_instances.
 *
 * New columns (alert_rules):
 *   priority            varchar(3)  default 'P3'   (P1-P5)
 *   caption             text        nullable        (short human caption)
 *   policy              jsonb       nullable        ({ name, description?, runbookUrl? })
 *   impacted_resources  jsonb       default '[]'    (string[] of affected resources)
 *   tags                jsonb       default '[]'    (AlertTag[] comprehensive metadata)
 *
 * New columns (alert_instances):
 *   priority            varchar(3)  default 'P3'
 *   caption             text        nullable
 *   policy              jsonb       nullable
 *   impacted_resources  jsonb       default '[]'
 *   tags                jsonb       default '[]'
 *   query               text        nullable        (snapshot of triggering query)
 *   query_language      varchar(20) nullable
 *   snapshot_url        varchar(500) nullable       (snapshot image artifact URL)
 *   snapshot_status     varchar(10) nullable        (present | cleaned | failed)
 *   snapshot_generated_at timestamptz nullable
 *
 * Existing rows are backfilled: priority is derived from severity
 * (critical -> P1, warning -> P3, info -> P5).
 */
export class AddComprehensiveAlertMetadata1710000000013
  implements MigrationInterface
{
  name = "AddComprehensiveAlertMetadata1710000000013";

  async up(queryRunner: QueryRunner): Promise<void> {
    // ---------------- alert_rules ----------------
    await queryRunner.query(`
      ALTER TABLE "alert_rules"
      ADD COLUMN IF NOT EXISTS "priority" varchar(3) NOT NULL DEFAULT 'P3'
    `);
    await queryRunner.query(`
      ALTER TABLE "alert_rules"
      ADD COLUMN IF NOT EXISTS "caption" text
    `);
    await queryRunner.query(`
      ALTER TABLE "alert_rules"
      ADD COLUMN IF NOT EXISTS "policy" jsonb
    `);
    await queryRunner.query(`
      ALTER TABLE "alert_rules"
      ADD COLUMN IF NOT EXISTS "impacted_resources" jsonb NOT NULL DEFAULT '[]'
    `);
    await queryRunner.query(`
      ALTER TABLE "alert_rules"
      ADD COLUMN IF NOT EXISTS "tags" jsonb NOT NULL DEFAULT '[]'
    `);

    // Backfill priority from severity for existing rules
    await queryRunner.query(`
      UPDATE "alert_rules" SET "priority" = CASE
        WHEN "severity" = 'critical' THEN 'P1'
        WHEN "severity" = 'warning' THEN 'P3'
        WHEN "severity" = 'info' THEN 'P5'
        ELSE 'P3'
      END
    `);

    await queryRunner.query(`
      ALTER TABLE "alert_rules"
      DROP CONSTRAINT IF EXISTS "CHK_alert_rules_priority"
    `);
    await queryRunner.query(`
      ALTER TABLE "alert_rules"
      ADD CONSTRAINT "CHK_alert_rules_priority"
      CHECK ("priority" IN ('P1','P2','P3','P4','P5'))
    `);

    // ---------------- alert_instances ----------------
    await queryRunner.query(`
      ALTER TABLE "alert_instances"
      ADD COLUMN IF NOT EXISTS "priority" varchar(3) NOT NULL DEFAULT 'P3'
    `);
    await queryRunner.query(`
      ALTER TABLE "alert_instances"
      ADD COLUMN IF NOT EXISTS "caption" text
    `);
    await queryRunner.query(`
      ALTER TABLE "alert_instances"
      ADD COLUMN IF NOT EXISTS "policy" jsonb
    `);
    await queryRunner.query(`
      ALTER TABLE "alert_instances"
      ADD COLUMN IF NOT EXISTS "impacted_resources" jsonb NOT NULL DEFAULT '[]'
    `);
    await queryRunner.query(`
      ALTER TABLE "alert_instances"
      ADD COLUMN IF NOT EXISTS "tags" jsonb NOT NULL DEFAULT '[]'
    `);
    await queryRunner.query(`
      ALTER TABLE "alert_instances"
      ADD COLUMN IF NOT EXISTS "query" text
    `);
    await queryRunner.query(`
      ALTER TABLE "alert_instances"
      ADD COLUMN IF NOT EXISTS "query_language" varchar(20)
    `);
    await queryRunner.query(`
      ALTER TABLE "alert_instances"
      ADD COLUMN IF NOT EXISTS "snapshot_url" varchar(500)
    `);
    await queryRunner.query(`
      ALTER TABLE "alert_instances"
      ADD COLUMN IF NOT EXISTS "snapshot_status" varchar(10)
    `);
    await queryRunner.query(`
      ALTER TABLE "alert_instances"
      ADD COLUMN IF NOT EXISTS "snapshot_generated_at" timestamptz
    `);

    // Backfill priority from severity for existing instances
    await queryRunner.query(`
      UPDATE "alert_instances" SET "priority" = CASE
        WHEN "severity" = 'critical' THEN 'P1'
        WHEN "severity" = 'warning' THEN 'P3'
        WHEN "severity" = 'info' THEN 'P5'
        ELSE 'P3'
      END
    `);

    await queryRunner.query(`
      ALTER TABLE "alert_instances"
      DROP CONSTRAINT IF EXISTS "CHK_alert_instances_priority"
    `);
    await queryRunner.query(`
      ALTER TABLE "alert_instances"
      ADD CONSTRAINT "CHK_alert_instances_priority"
      CHECK ("priority" IN ('P1','P2','P3','P4','P5'))
    `);

    await queryRunner.query(`
      ALTER TABLE "alert_instances"
      DROP CONSTRAINT IF EXISTS "CHK_alert_instances_snapshot_status"
    `);
    await queryRunner.query(`
      ALTER TABLE "alert_instances"
      ADD CONSTRAINT "CHK_alert_instances_snapshot_status"
      CHECK (
        "snapshot_status" IS NULL OR
        "snapshot_status" IN ('present','cleaned','failed')
      )
    `);

    // Snapshot lookups by status for the retention sweeper
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_alert_instances_snapshot_status"
      ON "alert_instances" ("snapshot_status")
      WHERE "snapshot_status" IS NOT NULL
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS "IDX_alert_instances_snapshot_status"
    `);
    await queryRunner.query(`
      ALTER TABLE "alert_instances"
      DROP CONSTRAINT IF EXISTS "CHK_alert_instances_snapshot_status"
    `);
    await queryRunner.query(`
      ALTER TABLE "alert_instances"
      DROP CONSTRAINT IF EXISTS "CHK_alert_instances_priority"
    `);
    await queryRunner.query(`
      ALTER TABLE "alert_instances"
      DROP COLUMN IF EXISTS "snapshot_generated_at"
    `);
    await queryRunner.query(`
      ALTER TABLE "alert_instances"
      DROP COLUMN IF EXISTS "snapshot_status"
    `);
    await queryRunner.query(`
      ALTER TABLE "alert_instances"
      DROP COLUMN IF EXISTS "snapshot_url"
    `);
    await queryRunner.query(`
      ALTER TABLE "alert_instances"
      DROP COLUMN IF EXISTS "query_language"
    `);
    await queryRunner.query(`
      ALTER TABLE "alert_instances"
      DROP COLUMN IF EXISTS "query"
    `);
    await queryRunner.query(`
      ALTER TABLE "alert_instances"
      DROP COLUMN IF EXISTS "tags"
    `);
    await queryRunner.query(`
      ALTER TABLE "alert_instances"
      DROP COLUMN IF EXISTS "impacted_resources"
    `);
    await queryRunner.query(`
      ALTER TABLE "alert_instances"
      DROP COLUMN IF EXISTS "policy"
    `);
    await queryRunner.query(`
      ALTER TABLE "alert_instances"
      DROP COLUMN IF EXISTS "caption"
    `);
    await queryRunner.query(`
      ALTER TABLE "alert_instances"
      DROP COLUMN IF EXISTS "priority"
    `);

    await queryRunner.query(`
      ALTER TABLE "alert_rules"
      DROP CONSTRAINT IF EXISTS "CHK_alert_rules_priority"
    `);
    await queryRunner.query(`
      ALTER TABLE "alert_rules"
      DROP COLUMN IF EXISTS "tags"
    `);
    await queryRunner.query(`
      ALTER TABLE "alert_rules"
      DROP COLUMN IF EXISTS "impacted_resources"
    `);
    await queryRunner.query(`
      ALTER TABLE "alert_rules"
      DROP COLUMN IF EXISTS "policy"
    `);
    await queryRunner.query(`
      ALTER TABLE "alert_rules"
      DROP COLUMN IF EXISTS "caption"
    `);
    await queryRunner.query(`
      ALTER TABLE "alert_rules"
      DROP COLUMN IF EXISTS "priority"
    `);
  }
}
