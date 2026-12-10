/**
 * IAM Seed: Role Permissions
 * Order: 07 (depends on roles and permissions)
 */

import { DataSource } from "typeorm";
import { BaseSeed } from "../../../../../database/shared/BaseSeed";
import { allRolePermissions } from "./role-permissions";

export class RolePermissionsSeed extends BaseSeed {
  name = "RolePermissionsSeed";
  moduleName = "iam";
  order = 7;
  dependencies = ["RolesSeed", "PermissionsSeed"];

  async run(dataSource: DataSource): Promise<void> {
    this.log("Seeding role permissions...");

    let totalInserted = 0;

    for (const [roleName, permissionNames] of Object.entries(
      allRolePermissions,
    )) {
      // Get role
      const role = await this.findRecord<{ id: string }>(dataSource, "roles", {
        name: roleName,
      });
      if (!role) {
        this.logError(`Role not found: ${roleName}`);
        continue;
      }

      let roleInserted = 0;
      for (const permName of permissionNames) {
        // Get permission
        const permission = await this.findRecord<{ id: string }>(
          dataSource,
          "permissions",
          { name: permName },
        );

        if (!permission) {
          this.logError(`Permission not found: ${permName}`);
          continue;
        }

        // Check if mapping exists
        const exists = await this.recordExists(dataSource, "role_permissions", {
          role_id: role.id,
          permission_id: permission.id,
        });

        if (!exists) {
          await dataSource.query(
            `INSERT INTO "role_permissions" ("role_id", "permission_id") VALUES ($1, $2)`,
            [role.id, permission.id],
          );
          roleInserted++;
          totalInserted++;
        }
      }

      if (roleInserted > 0) {
        this.logSuccess(`${roleName}: ${roleInserted} permissions assigned`);
      } else {
        this.logSkip(`${roleName}: all permissions already assigned`);
      }
    }

    this.log(`Role permissions seeded: ${totalInserted} assignments created`);
  }
}
