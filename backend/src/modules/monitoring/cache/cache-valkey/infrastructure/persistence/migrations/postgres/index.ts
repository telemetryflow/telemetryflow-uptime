import { MigrationInterface } from 'typeorm';
import { CreateCacheValkeyInstances1723003000000 } from './1723003000000-CreateCacheValkeyInstancesTable';

export const CacheValkeyPostgresMigrations: (new () => MigrationInterface)[] = [
  CreateCacheValkeyInstances1723003000000,
];

export { CreateCacheValkeyInstances1723003000000 };
