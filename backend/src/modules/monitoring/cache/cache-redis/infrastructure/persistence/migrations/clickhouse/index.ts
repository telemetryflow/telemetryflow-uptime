/**
 * Cache Redis Monitoring — ClickHouse Migrations Index
 */

import { CreateCacheRedisMetrics1723001001 } from './1723001001-CreateCacheRedisMetrics';

export { CreateCacheRedisMetrics1723001001 };

/** Named array export for migration runner discovery */
export const CacheRedisClickHouseMigrations = [
  CreateCacheRedisMetrics1723001001,
];
