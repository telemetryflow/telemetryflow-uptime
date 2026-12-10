/**
 * Graph Registry — CACHE MONITORING (CAH)
 * Cache monitoring: Redis, Memcache, Valkey
 * ID scheme: CAH1####
 */

import type { GraphDefinition } from "./types";

import { CAH_OVERVIEW_GRAPHS } from "./cah/overview";
import { CAH_DETAIL_GRAPHS } from "./cah/detail";

export const CAH_GRAPHS: GraphDefinition[] = [
  ...CAH_OVERVIEW_GRAPHS,
  ...CAH_DETAIL_GRAPHS,
];
