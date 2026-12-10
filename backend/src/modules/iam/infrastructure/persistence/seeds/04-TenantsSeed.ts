/**
 * IAM Seed: Tenants
 * Order: 04 (depends on workspaces)
 * Tenant definitions come from database/shared/SeedTenancy per org
 * (each tenant binds to its org workspace via workspaceCode).
 */

import { DataSource } from "typeorm";
import { BaseSeed } from "../../../../../database/shared/BaseSeed";
import { SEED_ORGANIZATIONS } from "../../../../../database/shared/SeedTenancy";

export class TenantsSeed extends BaseSeed {
  name = "TenantsSeed";
  moduleName = "iam";
  order = 4;
  dependencies = ["WorkspacesSeed"];

  async run(dataSource: DataSource): Promise<void> {
    this.log("Seeding tenants...");

    let inserted = 0;
    let total = 0;

    for (const org of SEED_ORGANIZATIONS) {
      for (const tenant of org.tenants) {
        total++;

        const workspace = await this.findRecord<{ workspace_id: string }>(
          dataSource,
          "workspaces",
          { code: tenant.workspaceCode },
        );

        if (!workspace) {
          this.logError(`Workspace (${tenant.workspaceCode}) not found, skipping tenant ${tenant.code}.`);
          continue;
        }

        const exists = await this.recordExists(dataSource, "tenants", {
          code: tenant.code,
          workspace_id: workspace.workspace_id,
        });

        if (!exists) {
          await dataSource.query(
            `INSERT INTO "tenants" ("code", "name", "description", "domain", "workspace_id", "is_active")
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [
              tenant.code,
              tenant.name,
              tenant.description,
              tenant.domain,
              workspace.workspace_id,
              true,
            ],
          );
          this.logSuccess(`Created tenant: ${tenant.code}`);
          inserted++;
        } else {
          this.logSkip(`Tenant exists: ${tenant.code}`);
        }
      }
    }

    this.log(`Tenants seeded: ${inserted} created, ${total - inserted} skipped`);
  }
}
