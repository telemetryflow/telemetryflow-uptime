/**
 * IAM Seed: Permissions
 * Order: 06 (base entity for RBAC)
 */

import { DataSource } from "typeorm";
import { BaseSeed } from "../../../../../database/shared/BaseSeed";
import { allPermissions } from "./permissions";

export class PermissionsSeed extends BaseSeed {
  name = "PermissionsSeed";
  moduleName = "iam";
  order = 6;
  dependencies = [];

  async run(dataSource: DataSource): Promise<void> {
    this.log("Seeding permissions...");

    let inserted = 0;
    for (const perm of allPermissions) {
      const wasInserted = await this.insertIfNotExists(
        dataSource,
        "permissions",
        {
          name: perm.name,
          description: perm.description,
          resource: perm.resource,
          action: perm.action,
          is_active: true,
        },
        "name",
      );

      if (wasInserted) {
        this.logSuccess(`Created permission: ${perm.name}`);
        inserted++;
      } else {
        this.logSkip(`Permission exists: ${perm.name}`);
      }
    }

    this.log(
      `Permissions seeded: ${inserted} created, ${allPermissions.length - inserted} skipped`,
    );
  }
}
