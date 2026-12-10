import { MigrationInterface } from 'typeorm';
import { CreateCacheMemcacheInstances1723002000000 } from './1723002000000-CreateCacheMemcacheInstancesTable';

export const CacheMemcachePostgresMigrations: (new () => MigrationInterface)[] = [
  CreateCacheMemcacheInstances1723002000000,
];

export { CreateCacheMemcacheInstances1723002000000 };
