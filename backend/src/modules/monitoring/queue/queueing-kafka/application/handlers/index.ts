// Command Handlers
export * from './RegisterInstance.handler';

// Query Handlers
export * from './RegisterInstance.handler';
export * from './GetInstanceMetrics.handler';
export * from './GetOverview.handler';
export * from './GetQueueKafkaSummary.handler';
export * from './GetQueueKafkaTopics.handler';
export * from './GetQueueKafkaConsumerGroups.handler';

import { RegisterInstanceHandler } from './RegisterInstance.handler';
import { GetInstanceMetricsHandler } from './GetInstanceMetrics.handler';
import { GetOverviewHandler } from './GetOverview.handler';
import { GetQueueKafkaSummaryHandler } from './GetQueueKafkaSummary.handler';
import { GetQueueKafkaTopicsHandler } from './GetQueueKafkaTopics.handler';
import { GetQueueKafkaConsumerGroupsHandler } from './GetQueueKafkaConsumerGroups.handler';

export const CommandHandlers = [RegisterInstanceHandler];

export const QueryHandlers = [
  GetInstanceMetricsHandler,
  GetOverviewHandler,
  GetQueueKafkaSummaryHandler,
  GetQueueKafkaTopicsHandler,
  GetQueueKafkaConsumerGroupsHandler,
];
