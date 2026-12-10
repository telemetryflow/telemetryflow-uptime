/**
 * Data Migration: Seed AI Intelligence Permissions
 * Applies ai-intelligence:* permissions to all 5 roles for existing environments.
 * Uses INSERT ... ON CONFLICT DO NOTHING — fully idempotent and safe to re-run.
 * Migration range: 1723*
 */
import { QueryRunner } from "typeorm";
import { BaseMigration } from "@/database/shared/BaseMigration";

export class SeedAIIntelligencePermissions1723000000099 extends BaseMigration {
  name = "SeedAIIntelligencePermissions1723000000099";
  moduleName = "ai-intelligence";

  async up(queryRunner: QueryRunner): Promise<void> {
    // 1. Insert the 4 ai-intelligence permissions — ON CONFLICT (name) DO NOTHING
    // permissions table has a unique constraint on `name`
    await queryRunner.query(`
      INSERT INTO "permissions" ("id", "name", "description", "resource", "action", "created_at", "updated_at")
      VALUES
        (gen_random_uuid(), 'ai-intelligence:read',   'Read AI Intelligence data (anomaly events, detection rules, predictions, remediation plans, cost data)',          'ai-intelligence', 'read',   NOW(), NOW()),
        (gen_random_uuid(), 'ai-intelligence:write',  'Create and update AI Intelligence configurations (detection rules, prediction models, budgets)',                  'ai-intelligence', 'write',  NOW(), NOW()),
        (gen_random_uuid(), 'ai-intelligence:delete', 'Delete AI Intelligence configurations',                                                                           'ai-intelligence', 'delete', NOW(), NOW()),
        (gen_random_uuid(), 'ai-intelligence:manage', 'Full AI Intelligence management including admin operations',                                                       'ai-intelligence', 'manage', NOW(), NOW())
      ON CONFLICT (name) DO NOTHING
    `);

    // 2. Assign permissions to roles.
    // role_permissions has unique index IDX_role_permissions_unique on (role_id, permission_id).
    // ON CONFLICT (role_id, permission_id) DO NOTHING makes this fully idempotent.
    //
    // Role → permission matrix:
    //   Super Administrator + Administrator : read + write + delete + manage
    //   Developer                           : read + write
    //   Viewer + Demo                       : read only

    await queryRunner.query(`
      INSERT INTO "role_permissions" ("id", "role_id", "permission_id", "created_at")
      SELECT gen_random_uuid(), r.id, p.id, NOW()
      FROM "roles" r
      CROSS JOIN "permissions" p
      WHERE p.name IN ('ai-intelligence:read', 'ai-intelligence:write', 'ai-intelligence:delete', 'ai-intelligence:manage')
        AND r.name IN ('Super Administrator', 'Administrator')
      ON CONFLICT (role_id, permission_id) DO NOTHING
    `);

    await queryRunner.query(`
      INSERT INTO "role_permissions" ("id", "role_id", "permission_id", "created_at")
      SELECT gen_random_uuid(), r.id, p.id, NOW()
      FROM "roles" r
      CROSS JOIN "permissions" p
      WHERE p.name IN ('ai-intelligence:read', 'ai-intelligence:write')
        AND r.name = 'Developer'
      ON CONFLICT (role_id, permission_id) DO NOTHING
    `);

    await queryRunner.query(`
      INSERT INTO "role_permissions" ("id", "role_id", "permission_id", "created_at")
      SELECT gen_random_uuid(), r.id, p.id, NOW()
      FROM "roles" r
      CROSS JOIN "permissions" p
      WHERE p.name = 'ai-intelligence:read'
        AND r.name IN ('Viewer', 'Demo')
      ON CONFLICT (role_id, permission_id) DO NOTHING
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DELETE FROM "role_permissions"
      WHERE "permission_id" IN (
        SELECT id FROM "permissions" WHERE resource = 'ai-intelligence'
      )
    `);

    await queryRunner.query(`
      DELETE FROM "permissions" WHERE resource = 'ai-intelligence'
    `);
  }
}
