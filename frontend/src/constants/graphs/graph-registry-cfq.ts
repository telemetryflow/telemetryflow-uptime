/**
 * Graph Registry — CONFLUENT KAFKA MONITORING (CFQ)
 * Confluent Cloud / Platform Kafka monitoring
 * ID scheme: CFQ1####
 */

import type { GraphDefinition } from "./types";
import { CFQ_CLUSTERS_GRAPHS } from "./cfq/clusters";

export const CFQ_GRAPHS: GraphDefinition[] = [
  ...CFQ_CLUSTERS_GRAPHS,
];
