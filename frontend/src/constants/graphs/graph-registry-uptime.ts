/**
 * Graph Registry — UPTIME (UPT)
 * 18 graph definitions
 *
 * Auto-extracted from graph-registry.ts
 */

import type { GraphDefinition } from "./types";

import { UPT_MAIN_GRAPHS } from "./uptime/main";
import { UPT_TIMESERIES_GRAPHS } from "./uptime/timeseries";

export const UPT_GRAPHS: GraphDefinition[] = [
  ...UPT_MAIN_GRAPHS,
  ...UPT_TIMESERIES_GRAPHS,
];
