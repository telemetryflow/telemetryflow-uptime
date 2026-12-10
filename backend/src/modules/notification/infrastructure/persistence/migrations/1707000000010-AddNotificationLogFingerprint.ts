import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Notifications: add `fingerprint` to notification_logs so repeat sends of the
 * SAME alert (identified by its fingerprint) to the SAME channel can be deduped
 * within a cooldown window — no duplicate notifications on alert flaps.
 */
export class AddNotificationLogFingerprint1707000000010
  implements MigrationInterface
{
  name = "AddNotificationLogFingerprint1707000000010";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE notification_logs ADD COLUMN IF NOT EXISTS fingerprint varchar(255)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS IDX_notification_logs_org_fp_channel
         ON notification_logs (organization_id, fingerprint, channel, created_at)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS IDX_notification_logs_org_fp_channel`,
    );
    await queryRunner.query(
      `ALTER TABLE notification_logs DROP COLUMN IF EXISTS fingerprint`,
    );
  }
}
