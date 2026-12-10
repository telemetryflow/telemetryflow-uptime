/**
 * Graph Registry — ALERTS (ALR)
 * 4 graph definitions
 *
 * Auto-extracted from graph-registry.ts
 */

import type { GraphDefinition } from "./types";

import { ALR_ALERTS_GRAPHS } from "./alerts/alerts";

export const ALR_GRAPHS: GraphDefinition[] = [
  ...ALR_ALERTS_GRAPHS,
];
