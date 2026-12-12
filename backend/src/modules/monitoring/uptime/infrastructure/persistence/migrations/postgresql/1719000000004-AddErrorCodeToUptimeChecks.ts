import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Uptime Migration: Add error_code to uptime_checks
 * Timestamp: 1719000000004 (Uptime module range)
 *
 * Adds a stable machine-readable error/outcome code to each check record
 * (e.g. ECONNREFUSED, ETIMEDOUT, ENOTFOUND, HTTP_500, SSL_EXPIRED, SSL_EXPIRING,
 * ERR_INVALID_URL). This complements the free-text `error`/`message` columns and
 * lets the UI and the AI assistant group and reason about failures by cause.
 */
export class AddErrorCodeToUptimeChecks1719000000004
  implements MigrationInterface
{
  name = "AddErrorCodeToUptimeChecks1719000000004";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE uptime_checks ADD COLUMN IF NOT EXISTS error_code VARCHAR(64)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_checks_error_code ON uptime_checks(error_code)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS idx_checks_error_code`);
    await queryRunner.query(
      `ALTER TABLE uptime_checks DROP COLUMN IF EXISTS error_code`,
    );
  }
}
