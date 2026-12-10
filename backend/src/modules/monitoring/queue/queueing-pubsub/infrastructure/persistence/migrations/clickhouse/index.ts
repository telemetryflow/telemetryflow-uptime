/**
 * Queueing Pub/Sub Monitoring — ClickHouse Migrations Index
 */

import { CreateQueuePubsubMetrics1723009000001 } from './1723009000001-CreateQueuePubsubMetrics';

export { CreateQueuePubsubMetrics1723009000001 };

/** Named array export for migration runner discovery */
export const QueuePubsubClickHouseMigrations = [
  CreateQueuePubsubMetrics1723009000001,
];
