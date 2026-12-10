import { MigrationInterface } from 'typeorm';
import { CreateQueueKafkaInstances1723004000000 } from './1723004000000-CreateQueueKafkaInstances';

export const QueueKafkaPostgresMigrations: (new () => MigrationInterface)[] = [
  CreateQueueKafkaInstances1723004000000,
];

export { CreateQueueKafkaInstances1723004000000 };
