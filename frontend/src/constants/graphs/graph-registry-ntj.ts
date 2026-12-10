/**
 * Graph Registry — NATS JETSTREAM MONITORING (NTJ)
 * NATS JetStream persistent messaging monitoring
 * ID scheme: NTJ1####
 */

import type { GraphDefinition } from "./types";
import { NTJ_STREAMS_GRAPHS } from "./ntj/streams";
import { NTJ_OVERVIEW_GRAPHS } from "./ntj/overview";
import { NTJ_INSTANCE_DRAWER_GRAPHS } from "./ntj/instance-drawer";

export const NTJ_GRAPHS: GraphDefinition[] = [
  ...NTJ_STREAMS_GRAPHS,
  ...NTJ_OVERVIEW_GRAPHS,
  ...NTJ_INSTANCE_DRAWER_GRAPHS,
];
