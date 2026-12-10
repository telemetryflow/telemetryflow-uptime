/**
 * Subscription Module Seeds Index
 *
 * Exports all Subscription seeds for the modular seed runner.
 */

import type { PostgresSeed } from "../../../../../database/shared/interfaces";
import { DefaultPlansSeed } from "./01-DefaultPlansSeed";
import { DemoSubscriptionSeed } from "./02-DemoSubscriptionSeed";

/**
 * All Subscription module seeds in execution order
 */
export const SubscriptionSeeds: (new () => PostgresSeed)[] = [
  DefaultPlansSeed,
  DemoSubscriptionSeed,
];

export { DefaultPlansSeed, DemoSubscriptionSeed };
