import { MigrationInterface } from 'typeorm';
import { CreateNatsCoreInstances1723010000000 } from './1723010000000-CreateNatsCoreInstancesTable';

export const NatsCorePostgresMigrations: (new () => MigrationInterface)[] = [
  CreateNatsCoreInstances1723010000000,
];

export { CreateNatsCoreInstances1723010000000 };
