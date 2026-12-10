/**
 * IAM Migration: Add user access-scope columns
 *
 * - region_scope: region code(s) a user is bound to. NULL = unrestricted
 *   (Super Human). Super Administrator seeds as 'us-west-2'.
 * - is_hidden: hidden platform-internal accounts (Super Human) — excluded
 *   from every user listing row.
 */

import { MigrationInterface, QueryRunner } from "typeorm";

export class AddUserScopeColumns1700000000023 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "region_scope" varchar(100) NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "is_hidden" boolean NOT NULL DEFAULT false`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "idx_users_is_hidden" ON "users" ("is_hidden")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_users_is_hidden"`);
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN IF EXISTS "is_hidden"`);
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN IF EXISTS "region_scope"`);
  }
}
