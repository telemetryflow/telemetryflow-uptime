/**
 * Flare Module Seeds — Index
 *
 * Aggregates the flare seed classes in execution order. Demo/mock data ONLY —
 * the seed-runner registers this module with `mockOnly: true`, so these rows are
 * seeded only when `TELEMETRYFLOW_USE_MOCK=true` or `SEED_DEMO_DATA=true`.
 *
 *   01-MockFlaresSeed.ts → sample irm_flares rows per organization
 */

import { DataSource } from "typeorm";
import { Logger } from "@nestjs/common";
import { MockFlaresSeed } from "./01-MockFlaresSeed";

const seedsLogger = new Logger("FlareSeeds");

export { MockFlaresSeed } from "./01-MockFlaresSeed";

export const FlareSeeds = [MockFlaresSeed];

export async function runFlareSeeds(dataSource: DataSource): Promise<void> {
  seedsLogger.log("Running Flare Module Seeds");

  for (const SeedClass of FlareSeeds) {
    const seed = new SeedClass();
    await seed.run(dataSource);
  }

  seedsLogger.log("Flare Module Seeds Complete");
}
