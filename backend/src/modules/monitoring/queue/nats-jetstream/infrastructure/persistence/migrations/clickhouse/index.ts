/**
 * NATS JetStream Monitoring — ClickHouse Migrations Index
 */

import { CreateNatsJetstreamMetricsTable } from './1723011000001-CreateNatsJetstreamMetricsTable';

export { CreateNatsJetstreamMetricsTable };

/** Named array export for migration runner discovery */
export const NatsJetstreamClickHouseMigrations = [
  CreateNatsJetstreamMetricsTable,
];
