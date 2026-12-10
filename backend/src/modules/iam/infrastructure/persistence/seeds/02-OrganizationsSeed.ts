/**
 * IAM Seed: Organizations
 * Order: 02 (depends on regions)
 *
 * ONE organization set per platform (no brand mixing) — definitions and
 * region bindings come from database/shared/SeedTenancy.
 */

import { DataSource } from "typeorm";
import { BaseSeed } from "../../../../../database/shared/BaseSeed";
import { SEED_ORGANIZATIONS } from "../../../../../database/shared/SeedTenancy";

export class OrganizationsSeed extends BaseSeed {
  name = "OrganizationsSeed";
  moduleName = "iam";
  order = 2;
  dependencies = ["RegionsSeed"];

  async run(dataSource: DataSource): Promise<void> {
    this.log("Seeding organizations...");

    // Region id per code (orgs bind to their region per topology)
    const regionIds = new Map<string, string>();
    for (const org of SEED_ORGANIZATIONS) {
      if (regionIds.has(org.regionCode)) continue;
      const region = await this.findRecord<{ id: string }>(
        dataSource,
        "regions",
        { code: org.regionCode },
      );
      if (!region) {
        this.logError(`Region (${org.regionCode}) not found. Run RegionsSeed first.`);
        return;
      }
      regionIds.set(org.regionCode, region.id);
    }

    const organizations = SEED_ORGANIZATIONS;

    let inserted = 0;
    for (const org of organizations) {
      const wasInserted = await this.insertIfNotExists(
        dataSource,
        "organizations",
        {
          code: org.code,
          name: org.name,
          description: org.description,
          domain: org.domain,
          region_id: regionIds.get(org.regionCode)!,
          is_active: true,
        },
        "code",
      );

      if (wasInserted) {
        this.logSuccess(`Created organization: ${org.code} (${org.regionCode})`);
        inserted++;
      } else {
        this.logSkip(`Organization exists: ${org.code}`);
      }
    }

    this.log(
      `Organizations seeded: ${inserted} created, ${organizations.length - inserted} skipped`,
    );
  }
}
