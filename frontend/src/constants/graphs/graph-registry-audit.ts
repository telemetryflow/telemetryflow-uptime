/**
 * Graph Registry — Audit (AUD)
 * 4 graph definitions
 *
 * Auto-extracted from graph-registry.ts
 */

import type { GraphDefinition } from "./types";
import { AUD_AUDIT_GRAPHS } from "./audit/audit";

export const AUD_GRAPHS: GraphDefinition[] = [
  ...AUD_AUDIT_GRAPHS,
];
