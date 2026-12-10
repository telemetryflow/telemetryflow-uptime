/**
 * Graph Registry — NATS CORE MONITORING (NTC)
 * NATS core server connection / messaging monitoring
 * ID scheme: NTC1####
 */

import type { GraphDefinition } from "./types";

import { NTC_INSTANCE_DETAIL_GRAPHS } from "./ntc/instance-detail";
import { NTC_PERFORMANCE_GRAPHS } from "./ntc/performance";

export const NTC_GRAPHS: GraphDefinition[] = [
  ...NTC_INSTANCE_DETAIL_GRAPHS,
  ...NTC_PERFORMANCE_GRAPHS,
];
