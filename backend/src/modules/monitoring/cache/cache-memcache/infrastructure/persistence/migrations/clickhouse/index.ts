/**
 * Cache Memcache Monitoring — ClickHouse Migrations Index
 */

import { CreateCacheMemcacheMetrics1723002001 } from './1723002001-CreateCacheMemcacheMetrics';

export { CreateCacheMemcacheMetrics1723002001 };

/** Named array export for migration runner discovery */
export const CacheMemcacheClickHouseMigrations = [
  CreateCacheMemcacheMetrics1723002001,
];
