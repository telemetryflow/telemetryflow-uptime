// Command Handlers
export * from './RegisterInstance.handler';

// Query Handlers
export * from './RegisterInstance.handler';
export * from './GetInstanceMetrics.handler';
export * from './GetOverview.handler';
export * from './GetQueueConfluentKafkaSummary.handler';
export * from './GetQueueConfluentKafkaTopics.handler';
export * from './GetQueueConfluentKafkaConsumerGroups.handler';

import { RegisterInstanceHandler } from './RegisterInstance.handler';
import { GetInstanceMetricsHandler } from './GetInstanceMetrics.handler';
import { GetOverviewHandler } from './GetOverview.handler';
import { GetQueueConfluentKafkaSummaryHandler } from './GetQueueConfluentKafkaSummary.handler';
import { GetQueueConfluentKafkaTopicsHandler } from './GetQueueConfluentKafkaTopics.handler';
import { GetQueueConfluentKafkaConsumerGroupsHandler } from './GetQueueConfluentKafkaConsumerGroups.handler';

export const CommandHandlers = [RegisterInstanceHandler];

export const QueryHandlers = [
  GetInstanceMetricsHandler,
  GetOverviewHandler,
  GetQueueConfluentKafkaSummaryHandler,
  GetQueueConfluentKafkaTopicsHandler,
  GetQueueConfluentKafkaConsumerGroupsHandler,
];
