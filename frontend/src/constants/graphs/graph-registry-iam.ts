/**
 * Graph Registry — IAM (IAM)
 * 4 graph definitions
 *
 * Auto-extracted from graph-registry.ts
 */

import type { GraphDefinition } from "./types";

import { IAM_OVERVIEW_GRAPHS } from "./iam/overview";

export const IAM_GRAPHS: GraphDefinition[] = [
  ...IAM_OVERVIEW_GRAPHS,
];
