/**
 * Add notification_channel_ids column to detection_rules
 * Allows per-rule email notification channel configuration.
 * Migration range: 1723*
 */
import { QueryRunner } from "typeorm";
import { BaseMigration } from "@/database/shared/BaseMigration";

export class AddNotificationChannelIds1723000000002 extends BaseMigration {
  name = "AddNotificationChannelIds1723000000002";
  moduleName = "ai-intelligence";

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "detection_rules"
      ADD COLUMN IF NOT EXISTS "notification_channel_ids" JSONB NOT NULL DEFAULT '[]'
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "detection_rules" DROP COLUMN IF EXISTS "notification_channel_ids"
    `);
  }
}
