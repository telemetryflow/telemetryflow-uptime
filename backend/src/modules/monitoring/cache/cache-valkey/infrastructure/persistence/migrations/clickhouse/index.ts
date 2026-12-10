/**
 * Cache Valkey Monitoring — ClickHouse Migrations Index
 */

import { CreateCacheValkeyMetrics1723003001 } from './1723003001-CreateCacheValkeyMetrics';

export { CreateCacheValkeyMetrics1723003001 };

/** Named array export for migration runner discovery */
export const CacheValkeyClickHouseMigrations = [
  CreateCacheValkeyMetrics1723003001,
];
