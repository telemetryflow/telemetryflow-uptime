/**
 * Graph Registry — RETENTION (RET)
 * 4 graph definitions
 *
 * Auto-extracted from graph-registry.ts
 */

import type { GraphDefinition } from "./types";
import { RET_RETENTION_GRAPHS } from "./retention/retention";

export const RET_GRAPHS: GraphDefinition[] = [
  ...RET_RETENTION_GRAPHS,
];
