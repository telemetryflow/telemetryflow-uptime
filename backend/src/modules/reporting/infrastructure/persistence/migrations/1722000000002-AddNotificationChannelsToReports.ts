import { MigrationInterface, QueryRunner } from "typeorm";

export class AddNotificationChannelsToReports1722000000002 implements MigrationInterface {
  name = "AddNotificationChannelsToReports1722000000002";

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE report_definitions
      ADD COLUMN IF NOT EXISTS notification_channel_ids jsonb NOT NULL DEFAULT '[]'
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE report_definitions
      DROP COLUMN IF EXISTS notification_channel_ids
    `);
  }
}
