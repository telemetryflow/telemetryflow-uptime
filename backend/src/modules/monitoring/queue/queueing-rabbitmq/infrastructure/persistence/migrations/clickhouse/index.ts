/**
 * Queueing RabbitMQ Monitoring — ClickHouse Migrations Index
 */

import { CreateQueueRabbitmqMetrics1723006001 } from './1723006001-CreateQueueRabbitmqMetrics';

export { CreateQueueRabbitmqMetrics1723006001 };

/** Named array export for migration runner discovery */
export const QueueRabbitmqClickHouseMigrations = [
  CreateQueueRabbitmqMetrics1723006001,
];
