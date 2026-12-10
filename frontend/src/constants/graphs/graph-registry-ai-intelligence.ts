/**
 * Graph Registry — AI INTELLIGENCE (AID + PRM)
 * 8 graph definitions — anomaly detection + predictive maintenance charts
 *
 * Thin aggregator — sections live under ./ai-intelligence/*.
 * Order preserved identical to the original single-array definitions.
 */

import type { GraphDefinition } from "./types";

import { PRM_PREDICTIVE_GRAPHS } from "./ai-intelligence/predictive-maintenance";
import { AID_ANOMALY_GRAPHS } from "./ai-intelligence/anomaly-detection";

export const PRM_GRAPHS: GraphDefinition[] = [
  ...PRM_PREDICTIVE_GRAPHS,
];

export const AID_GRAPHS: GraphDefinition[] = [
  ...AID_ANOMALY_GRAPHS,
];
