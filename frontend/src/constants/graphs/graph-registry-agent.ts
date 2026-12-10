import type { GraphDefinition } from "./types";

import { AGT_OVERVIEW_GRAPHS } from "./agent/overview";
import { AGT_AGENT_GRAPHS } from "./agent/agent-graphs";

/**
 * Graph Registry — AGENT
 *
 * Aggregated from per-section files under ./agent/*.
 * Order preserved identical to the original single-array definition.
 */
export const AGT_GRAPHS: GraphDefinition[] = [
  ...AGT_OVERVIEW_GRAPHS,
  ...AGT_AGENT_GRAPHS,
];
