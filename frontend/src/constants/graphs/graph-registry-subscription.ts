/**
 * Graph Registry — SUBSCRIPTION (SUB)
 * 4 graph definitions
 *
 * Auto-extracted from graph-registry.ts
 */

import type { GraphDefinition } from "./types";
import { SUB_SUBSCRIPTION_GRAPHS } from "./subscription/subscription";

export const SUB_GRAPHS: GraphDefinition[] = [
  ...SUB_SUBSCRIPTION_GRAPHS,
];
