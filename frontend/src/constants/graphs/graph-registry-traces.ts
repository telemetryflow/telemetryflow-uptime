/**
 * Graph Registry — TRACES (TRC)
 * 17 graph definitions
 *
 * Auto-extracted from graph-registry.ts
 */

import type { GraphDefinition } from "./types";

import { TRC_CORE_GRAPHS } from "./traces/core";
import { TRC_MONITOR_GRAPHS } from "./traces/monitor";
import { TRC_STACK_TRACES_GRAPHS } from "./traces/stack-traces";
import { TRC_OPERATION_DETAIL_GRAPHS } from "./traces/operation-detail";

export const TRC_GRAPHS: GraphDefinition[] = [
  ...TRC_CORE_GRAPHS,
  ...TRC_MONITOR_GRAPHS,
  ...TRC_STACK_TRACES_GRAPHS,
  ...TRC_OPERATION_DETAIL_GRAPHS,
];
