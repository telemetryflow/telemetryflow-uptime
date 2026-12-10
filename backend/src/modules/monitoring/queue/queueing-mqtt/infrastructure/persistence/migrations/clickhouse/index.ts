/**
 * Queueing MQTT Monitoring — ClickHouse Migrations Index
 */

import { CreateQueueMqttMetrics1723008000001 } from './1723008000001-CreateQueueMqttMetrics';

export { CreateQueueMqttMetrics1723008000001 };

/** Named array export for migration runner discovery */
export const QueueMqttClickHouseMigrations = [
  CreateQueueMqttMetrics1723008000001,
];
