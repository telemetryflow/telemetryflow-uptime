/**
 * Graph Registry — HOME (HOM)
 * 8 graph definitions
 *
 * Auto-extracted from graph-registry.ts
 *
 * Thin aggregator — sections live under ./home/*.
 * Order preserved identical to the original single-array definition.
 */

import type { GraphDefinition } from "./types";

import { HOM_OVERVIEW_GRAPHS } from "./home/overview";

export const HOM_GRAPHS: GraphDefinition[] = [
  ...HOM_OVERVIEW_GRAPHS,
];
