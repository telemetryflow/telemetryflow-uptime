// Command Handlers
export * from './RegisterInstance.handler';

// Query Handlers
export * from './GetInstanceMetrics.handler';
export * from './GetOverview.handler';
export * from './GetSummary.handler';
export * from './GetSubscriptions.handler';

import { RegisterInstanceHandler } from './RegisterInstance.handler';
import { GetInstanceMetricsHandler } from './GetInstanceMetrics.handler';
import { GetOverviewHandler } from './GetOverview.handler';
import { GetSummaryHandler } from './GetSummary.handler';
import { GetSubscriptionsHandler } from './GetSubscriptions.handler';

export const CommandHandlers = [RegisterInstanceHandler];

export const QueryHandlers = [
  GetInstanceMetricsHandler,
  GetOverviewHandler,
  GetSummaryHandler,
  GetSubscriptionsHandler,
];
