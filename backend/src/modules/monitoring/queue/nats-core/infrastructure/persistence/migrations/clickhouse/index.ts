/**
 * NATS Core Monitoring — ClickHouse Migrations Index
 */

import { CreateNatsCoreMetricsTable } from './1723010000001-CreateNatsCoreMetricsTable';

export { CreateNatsCoreMetricsTable };

/** Named array export for migration runner discovery */
export const NatsCoreClickHouseMigrations = [
  CreateNatsCoreMetricsTable,
];
