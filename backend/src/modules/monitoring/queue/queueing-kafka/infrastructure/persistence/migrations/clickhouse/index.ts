/**
 * Queueing Kafka Monitoring — ClickHouse Migrations Index
 */

import { CreateQueueKafkaMetrics1723004001 } from './1723004001-CreateQueueKafkaMetrics';

export { CreateQueueKafkaMetrics1723004001 };

/** Named array export for migration runner discovery */
export const QueueKafkaClickHouseMigrations = [
  CreateQueueKafkaMetrics1723004001,
];
