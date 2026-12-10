/**
 * Alerting Module Seeds — Index
 *
 * Aggregates all alerting seed classes in execution order.
 * Each category lives in its own file:
 *
 *   01-AlertRulesSeed.ts           → Uptime / SSL / Status Page default alert rules
 *   02-NotificationChannelsSeed.ts → Default notification channels (all types)
 *   03-AlertInstancesSeed.ts       → Sample firing instances (mock mode only)
 */

import { DataSource } from "typeorm";
import { Logger } from "@nestjs/common";
import { AlertRulesSeed } from "./01-AlertRulesSeed";

const seedsLogger = new Logger("AlertingSeeds");
import { NotificationChannelsSeed } from "./02-NotificationChannelsSeed";
import { AlertInstancesSeed } from "./03-AlertInstancesSeed";

export { AlertRulesSeed } from "./01-AlertRulesSeed";
export { NotificationChannelsSeed } from "./02-NotificationChannelsSeed";
export { AlertInstancesSeed } from "./03-AlertInstancesSeed";

export const AlertingSeeds = [
  AlertRulesSeed,
  NotificationChannelsSeed,
  AlertInstancesSeed,
];

export async function runAlertingSeeds(dataSource: DataSource): Promise<void> {
  seedsLogger.log("Running Alerting Module Seeds");

  for (const SeedClass of AlertingSeeds) {
    const seed = new SeedClass();
    await seed.run(dataSource);
  }

  seedsLogger.log("Alerting Module Seeds Complete");
}
