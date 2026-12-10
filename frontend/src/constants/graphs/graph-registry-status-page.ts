/**
 * Graph Registry — STATUS PAGE (STP)
 * 8 graph definitions
 *
 * Auto-extracted from graph-registry.ts
 *
 * Thin aggregator — sections live under ./status-page/*.
 * Order preserved identical to the original single-array definition.
 */

import type { GraphDefinition } from "./types";

import { STP_STATUS_GRAPHS } from "./status-page/status-pages";

export const STP_GRAPHS: GraphDefinition[] = [
  ...STP_STATUS_GRAPHS,
];
