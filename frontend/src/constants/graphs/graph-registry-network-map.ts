import type { GraphDefinition } from "./types";

import { NWM_TOPOLOGY_GRAPHS } from "./network-map/topology";
import { NWM_K8S_FLOW_GRAPHS } from "./network-map/k8s-flows";
import { NWM_NODE_DETAIL_TREND_GRAPHS } from "./network-map/node-detail-trends";
import { NWM_INTERFACE_DETAIL_TREND_GRAPHS } from "./network-map/interface-detail-trends";
import { NWM_PILLAR_TREND_GRAPHS } from "./network-map/pillar-trends";
import { NWM_ANALYTICS_GRAPHS } from "./network-map/analytics";

/**
 * Graph Registry — NETWORK-MAP
 *
 * Aggregated from per-section files under ./network-map/*.
 * Order preserved identical to the original single-array definition.
 */
export const NWM_GRAPHS: GraphDefinition[] = [
  ...NWM_TOPOLOGY_GRAPHS,
  ...NWM_K8S_FLOW_GRAPHS,
  ...NWM_NODE_DETAIL_TREND_GRAPHS,
  ...NWM_INTERFACE_DETAIL_TREND_GRAPHS,
  ...NWM_PILLAR_TREND_GRAPHS,
  ...NWM_ANALYTICS_GRAPHS,
];
