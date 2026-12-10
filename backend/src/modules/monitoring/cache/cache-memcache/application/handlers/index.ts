// Command Handlers
export * from './RegisterInstance.handler';

// Query Handlers
export * from './GetInstanceMetrics.handler';
export * from './GetOverview.handler';

import { RegisterInstanceHandler } from './RegisterInstance.handler';
import { GetInstanceMetricsHandler } from './GetInstanceMetrics.handler';
import { GetOverviewHandler } from './GetOverview.handler';

export const CommandHandlers = [RegisterInstanceHandler];

export const QueryHandlers = [
  GetInstanceMetricsHandler,
  GetOverviewHandler,
];
