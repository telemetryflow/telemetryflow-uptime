import { MigrationInterface } from 'typeorm';
import { CreateCacheRedisInstances1723001000000 } from './1723001000000-CreateCacheRedisInstancesTable';

export const CacheRedisPostgresMigrations: (new () => MigrationInterface)[] = [
  CreateCacheRedisInstances1723001000000,
];

export { CreateCacheRedisInstances1723001000000 };
