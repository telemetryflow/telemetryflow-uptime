import { MigrationInterface } from 'typeorm';
import { CreateNatsJetstreamInstances1723011000000 } from './1723011000000-CreateNatsJetstreamInstancesTable';

export const NatsJetstreamPostgresMigrations: (new () => MigrationInterface)[] = [
  CreateNatsJetstreamInstances1723011000000,
];

export { CreateNatsJetstreamInstances1723011000000 };
