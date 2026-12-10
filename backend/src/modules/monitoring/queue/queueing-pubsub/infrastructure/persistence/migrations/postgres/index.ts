import { MigrationInterface } from 'typeorm';
import { CreateQueuePubsubInstances1723009000000 } from './1723009000000-CreateQueuePubsubInstances';

export const QueuePubsubPostgresMigrations: (new () => MigrationInterface)[] = [
  CreateQueuePubsubInstances1723009000000,
];

export { CreateQueuePubsubInstances1723009000000 };
