import type { GraphDefinition } from "./types";

import { INF_OVERVIEW_GRAPHS } from "./infra/overview";
import { INF_VM_RESOURCE_GRAPHS } from "./infra/vm-resource-graphs";
import { INF_VM_DETAIL_TREND_GRAPHS } from "./infra/vm-detail-trends";

/**
 * Graph Registry — INFRA
 *
 * Aggregated from per-section files under ./infra/*.
 * Order preserved identical to the original single-array definition.
 */
export const INF_GRAPHS: GraphDefinition[] = [
  ...INF_OVERVIEW_GRAPHS,
  ...INF_VM_RESOURCE_GRAPHS,
  ...INF_VM_DETAIL_TREND_GRAPHS,
];
