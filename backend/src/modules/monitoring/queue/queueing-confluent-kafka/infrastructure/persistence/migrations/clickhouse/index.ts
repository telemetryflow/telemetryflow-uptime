/**
 * Queueing Confluent Kafka Monitoring — ClickHouse Migrations Index
 */

import { CreateQueueConfluentKafkaMetrics1723005001 } from './1723005001-CreateQueueConfluentKafkaMetrics';

export { CreateQueueConfluentKafkaMetrics1723005001 };

/** Named array export for migration runner discovery */
export const QueueConfluentKafkaClickHouseMigrations = [
  CreateQueueConfluentKafkaMetrics1723005001,
];
