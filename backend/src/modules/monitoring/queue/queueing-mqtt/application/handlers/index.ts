// Command Handlers
export * from './RegisterInstance.handler';

// Query Handlers
export * from './GetInstanceMetrics.handler';
export * from './GetOverview.handler';
export * from './GetSummary.handler';
export * from './GetTopics.handler';

import { RegisterInstanceHandler } from './RegisterInstance.handler';
import { GetInstanceMetricsHandler } from './GetInstanceMetrics.handler';
import { GetOverviewHandler } from './GetOverview.handler';
import { GetSummaryHandler } from './GetSummary.handler';
import { GetTopicsHandler } from './GetTopics.handler';

export const CommandHandlers = [RegisterInstanceHandler];

export const QueryHandlers = [
  GetInstanceMetricsHandler,
  GetOverviewHandler,
  GetSummaryHandler,
  GetTopicsHandler,
];
