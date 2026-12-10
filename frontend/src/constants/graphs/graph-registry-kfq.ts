/**
 * Graph Registry — KAFKA QUEUE MONITORING (KFQ)
 * Kafka queue / topic / consumer group monitoring
 * ID scheme: KFQ1####
 */

import type { GraphDefinition } from "./types";
import { KFQ_TOPICS_GRAPHS } from "./kfq/topics";

export const KFQ_GRAPHS: GraphDefinition[] = [
  ...KFQ_TOPICS_GRAPHS,
];
