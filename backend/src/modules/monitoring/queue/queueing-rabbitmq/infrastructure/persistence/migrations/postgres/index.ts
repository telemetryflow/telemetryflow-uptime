import { MigrationInterface } from 'typeorm';
import { CreateQueueRabbitmqInstances1723006000000 } from './1723006000000-CreateQueueRabbitmqInstances';

export const QueueRabbitmqPostgresMigrations: (new () => MigrationInterface)[] = [
  CreateQueueRabbitmqInstances1723006000000,
];

export { CreateQueueRabbitmqInstances1723006000000 };
