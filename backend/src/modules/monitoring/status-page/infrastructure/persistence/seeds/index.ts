/**
 * Status Page Module Seeds — Index
 *
 * Exactly TWO status pages are seeded — one per organization (the platform has
 * only two orgs: TELEMETRIDATA + DEMO). Both surface the SAME set of current
 * uptime endpoints (each org's mirrored uptime monitors) in their current
 * positions (monitor-group display order):
 *
 *   01-TelemetriDataStatusPageSeed.ts → TELEMETRIDATA (default org):
 *        "TelemetryFlow Platform Status Page" (slug: telemetryflow) + incidents
 *        + subscribers.
 *   03-DemoStatusPageSeed.ts          → DEMO org:
 *        "TelemetryFlow Platform Status Page" (slug: demo) + subscribers.
 */

import { DataSource } from "typeorm";
import { Logger } from "@nestjs/common";
export { TelemetriDataStatusPageSeed } from "./01-TelemetriDataStatusPageSeed";
export { DemoStatusPageSeed } from "./03-DemoStatusPageSeed";

import { TelemetriDataStatusPageSeed } from "./01-TelemetriDataStatusPageSeed";
import { DemoStatusPageSeed } from "./03-DemoStatusPageSeed";

export const StatusPageSeeds = [
  TelemetriDataStatusPageSeed,
  DemoStatusPageSeed,
];

export const StatusPageSeedConfig = {
  moduleName: "monitoring-status-page",
  database: "postgres" as const,
  seeds: StatusPageSeeds,
};

export async function runStatusPageSeeds(dataSource: DataSource): Promise<void> {
  const logger = new Logger("StatusPageSeeds");
  logger.log("Running Status Page Seeds");

  for (const SeedClass of StatusPageSeeds) {
    const seed = new SeedClass();
    await seed.run(dataSource);
  }

  logger.log("Status Page Seeds Complete");
}
