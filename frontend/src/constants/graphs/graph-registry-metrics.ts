/**
 * Graph Registry — METRICS (MET)
 * 7 graph definitions
 *
 * Auto-extracted from graph-registry.ts
 *
 * Thin aggregator — sections live under ./metrics/*.
 * Order preserved identical to the original single-array definition.
 */

import type { GraphDefinition } from "./types";

import { MET_METRICS_GRAPHS } from "./metrics/metrics";

export const MET_GRAPHS: GraphDefinition[] = [
  ...MET_METRICS_GRAPHS,
];
