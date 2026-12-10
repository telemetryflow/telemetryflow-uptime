/**
 * Graph Registry — COST OPTIMIZATION (CST)
 * 4 graph definitions — cost trend, breakdown, by-provider, provider comparison
 */

import type { GraphDefinition } from "./types";
import { CST_COST_OPTIMIZATION_GRAPHS } from "./cost-optimization/cost-optimization";

export const CST_GRAPHS: GraphDefinition[] = [
  ...CST_COST_OPTIMIZATION_GRAPHS,
];
