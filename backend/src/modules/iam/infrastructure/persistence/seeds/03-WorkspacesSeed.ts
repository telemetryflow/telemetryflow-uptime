/**
 * IAM Seed: Workspaces
 * Order: 03 (depends on organizations)
 * Workspace codes/names come from database/shared/SeedTenancy per org.
 */

import { DataSource } from "typeorm";
import { BaseSeed } from "../../../../../database/shared/BaseSeed";
import { SEED_ORGANIZATIONS } from "../../../../../database/shared/SeedTenancy";

export class WorkspacesSeed extends BaseSeed {
  name = "WorkspacesSeed";
  moduleName = "iam";
  order = 3;
  dependencies = ["OrganizationsSeed"];

  async run(dataSource: DataSource): Promise<void> {
    this.log("Seeding workspaces...");

    let inserted = 0;
    let total = 0;

    for (const org of SEED_ORGANIZATIONS) {
      const orgRecord = await this.findRecord<{ organization_id: string }>(
        dataSource,
        "organizations",
        { code: org.code },
      );

      if (!orgRecord) {
        this.logError(`Organization (${org.code}) not found, skipping workspaces.`);
        continue;
      }

      for (const ws of org.workspaces) {
        total++;
        const exists = await this.recordExists(dataSource, "workspaces", {
          code: ws.code,
          organization_id: orgRecord.organization_id,
        });

        if (!exists) {
          await dataSource.query(
            `INSERT INTO "workspaces" ("code", "name", "description", "organization_id", "is_active")
             VALUES ($1, $2, $3, $4, $5)`,
            [ws.code, ws.name, ws.description, orgRecord.organization_id, true],
          );
          this.logSuccess(`Created workspace: ${ws.code}`);
          inserted++;
        } else {
          this.logSkip(`Workspace exists: ${ws.code}`);
        }
      }
    }

    this.log(`Workspaces seeded: ${inserted} created, ${total - inserted} skipped`);
  }
}
