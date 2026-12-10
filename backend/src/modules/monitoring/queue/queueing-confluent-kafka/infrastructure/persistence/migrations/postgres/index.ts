import { MigrationInterface } from 'typeorm';
import { CreateQueueConfluentKafkaInstances1723005000000 } from './1723005000000-CreateQueueConfluentKafkaInstances';

export const QueueConfluentKafkaPostgresMigrations: (new () => MigrationInterface)[] = [
  CreateQueueConfluentKafkaInstances1723005000000,
];

export { CreateQueueConfluentKafkaInstances1723005000000 };
