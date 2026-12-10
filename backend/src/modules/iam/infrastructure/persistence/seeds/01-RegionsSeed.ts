/**
 * IAM Seed: Regions
 * Order: 01 (base entity, no dependencies)
 * Region definitions come from database/shared/SeedTenancy (SEED_BRAND aware).
 */

import { DataSource } from "typeorm";
import { BaseSeed } from "../../../../../database/shared/BaseSeed";
import { SEED_REGIONS } from "../../../../../database/shared/SeedTenancy";

export class RegionsSeed extends BaseSeed {
  name = "RegionsSeed";
  moduleName = "iam";
  order = 1;
  dependencies = [];

  async run(dataSource: DataSource): Promise<void> {
    this.log("Seeding regions...");

    const regions = SEED_REGIONS;

    let inserted = 0;
    for (const region of regions) {
      const wasInserted = await this.insertIfNotExists(
        dataSource,
        "regions",
        {
          code: region.code,
          name: region.name,
          description: region.description,
          is_active: true,
        },
        "code",
      );

      if (wasInserted) {
        this.logSuccess(`Created region: ${region.code}`);
        inserted++;
      } else {
        this.logSkip(`Region exists: ${region.code}`);
      }
    }

    this.log(
      `Regions seeded: ${inserted} created, ${regions.length - inserted} skipped`,
    );
  }
}
