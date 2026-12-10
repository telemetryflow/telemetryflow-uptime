import { MigrationInterface } from 'typeorm';
import { CreateQueueMqttInstances1723008000000 } from './1723008000000-CreateQueueMqttInstances';

export const QueueMqttPostgresMigrations: (new () => MigrationInterface)[] = [
  CreateQueueMqttInstances1723008000000,
];

export { CreateQueueMqttInstances1723008000000 };
