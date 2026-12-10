import { MigrationInterface } from 'typeorm';
import { CreateRumApps1726000000001 } from './postgres/1726000000001-CreateRumApps';
import { CreateRumAppIndices1726000000002 } from './postgres/1726000000002-CreateRumAppIndices';

/**
 * RUM PostgreSQL migrations (named array — required for runner discovery).
 * Range 1726* (RUM module).
 */
export const RumMigrations: (new () => MigrationInterface)[] = [
  CreateRumApps1726000000001,
  CreateRumAppIndices1726000000002,
];

export { CreateRumApps1726000000001, CreateRumAppIndices1726000000002 };
