/**
 * Graph Registry — RABBITMQ MONITORING (RBT)
 * RabbitMQ queue, exchange, and vhost monitoring
 * ID scheme: RBT1####
 */

import type { GraphDefinition } from "./types";
import { RBT_QUEUES_GRAPHS } from "./rbt/queues";

export const RBT_GRAPHS: GraphDefinition[] = [
  ...RBT_QUEUES_GRAPHS,
];
