// Command Handlers
export * from './RegisterInstance.handler';

// Query Handlers
export * from './RegisterInstance.handler';
export * from './GetInstanceMetrics.handler';
export * from './GetOverview.handler';
export * from './GetQueueRabbitmqSummary.handler';
export * from './GetQueueRabbitmqQueues.handler';
export * from './GetQueueRabbitmqExchanges.handler';

import { RegisterInstanceHandler } from './RegisterInstance.handler';
import { GetInstanceMetricsHandler } from './GetInstanceMetrics.handler';
import { GetOverviewHandler } from './GetOverview.handler';
import { GetQueueRabbitmqSummaryHandler } from './GetQueueRabbitmqSummary.handler';
import { GetQueueRabbitmqQueuesHandler } from './GetQueueRabbitmqQueues.handler';
import { GetQueueRabbitmqExchangesHandler } from './GetQueueRabbitmqExchanges.handler';

export const CommandHandlers = [RegisterInstanceHandler];

export const QueryHandlers = [
  GetInstanceMetricsHandler,
  GetOverviewHandler,
  GetQueueRabbitmqSummaryHandler,
  GetQueueRabbitmqQueuesHandler,
  GetQueueRabbitmqExchangesHandler,
];
