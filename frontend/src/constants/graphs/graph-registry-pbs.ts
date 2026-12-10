/**
 * Graph Registry — GOOGLE PUB/SUB MONITORING (PBS)
 * Pub/Sub topic, subscription, and dead-letter monitoring
 * ID scheme: PBS1####
 */

import type { GraphDefinition } from "./types";
import { PBS_TOPICS_GRAPHS } from "./pubsub/topics";

export const PBS_GRAPHS: GraphDefinition[] = [
  ...PBS_TOPICS_GRAPHS,
];
