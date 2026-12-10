/**
 * IAM Migration: Revoke global permission-catalog mutation grants from Administrator
 * Timestamp: 1700000000024 (IAM module range)
 *
 * Follow-up to the seed change (role-permissions/administrator.ts) that removed
 * `permissions:write` and `permissions:assign` from the Administrator (tier-2,
 * org-scoped, NON-platform) role. Existing databases still carry the
 * role_permissions rows granting them, so a non-platform org Administrator could
 * still mutate the GLOBAL, tenant-shared permission catalog (Permission.controller
 * create/update/delete) — or hold the dead `permissions:assign`. This migration
 * revokes exactly those two grants from the Administrator role on existing DBs.
 *
 * Super Administrator (platform tier) is intentionally untouched — it keeps
 * catalog-mutation ability. Idempotent: deletes only matching rows; safe to
 * re-run. down() best-effort re-grants the two links.
 */

import { QueryRunner } from "typeorm";
import { BaseMigration } from "../../../../../database/shared/BaseMigration";

const ADMIN_ROLE_NAME = "Administrator";
const REVOKED_PERMISSIONS = ["permissions:write", "permissions:assign"];

export class RevokeAdminPermissionCatalogGrants1700000000024 extends BaseMigration {
  name = "RevokeAdminPermissionCatalogGrants1700000000024";
  moduleName = "iam";

  async up(queryRunner: QueryRunner): Promise<void> {
    this.log(
      "Revoking permissions:write / permissions:assign from the Administrator role...",
    );

    const roleRow = await queryRunner.query(
      `SELECT id FROM roles WHERE name = $1 LIMIT 1`,
      [ADMIN_ROLE_NAME],
    );
    if (!roleRow.length) {
      this.log(`Role not found, nothing to revoke: ${ADMIN_ROLE_NAME}`);
      return;
    }
    const roleId = roleRow[0].id;

    for (const permName of REVOKED_PERMISSIONS) {
      await queryRunner.query(
        `DELETE FROM role_permissions
         WHERE role_id = $1
           AND permission_id = (SELECT id FROM permissions WHERE name = $2 LIMIT 1)`,
        [roleId, permName],
      );
      this.log(`Revoked ${permName} from ${ADMIN_ROLE_NAME}`);
    }

    this.log("Administrator permission-catalog grants revoked.");
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    this.log(
      "Re-granting permissions:write / permissions:assign to the Administrator role (revert)...",
    );

    const roleRow = await queryRunner.query(
      `SELECT id FROM roles WHERE name = $1 LIMIT 1`,
      [ADMIN_ROLE_NAME],
    );
    if (!roleRow.length) {
      this.log(`Role not found, nothing to re-grant: ${ADMIN_ROLE_NAME}`);
      return;
    }
    const roleId = roleRow[0].id;

    for (const permName of REVOKED_PERMISSIONS) {
      const permRow = await queryRunner.query(
        `SELECT id FROM permissions WHERE name = $1 LIMIT 1`,
        [permName],
      );
      if (!permRow.length) {
        this.log(`Permission not found, skipping re-grant: ${permName}`);
        continue;
      }
      const permId = permRow[0].id;

      const assigned = await queryRunner.query(
        `SELECT 1 FROM role_permissions WHERE role_id = $1 AND permission_id = $2 LIMIT 1`,
        [roleId, permId],
      );
      if (!assigned.length) {
        await queryRunner.query(
          `INSERT INTO role_permissions (role_id, permission_id) VALUES ($1, $2)`,
          [roleId, permId],
        );
        this.log(`Re-granted ${permName} -> ${ADMIN_ROLE_NAME}`);
      }
    }

    this.log("Revert complete.");
  }
}
