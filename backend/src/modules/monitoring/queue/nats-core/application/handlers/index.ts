// Command Handlers
export * from './RegisterInstance.handler';

// Query Handlers
export * from './RegisterInstance.handler';
export * from './GetInstanceMetrics.handler';
export * from './GetOverview.handler';
export * from './GetNatsCoreSummary.handler';
export * from './GetNatsCoreSubjects.handler';

import { RegisterInstanceHandler } from './RegisterInstance.handler';
import { GetInstanceMetricsHandler } from './GetInstanceMetrics.handler';
import { GetOverviewHandler } from './GetOverview.handler';
import { GetNatsCoreSummaryHandler } from './GetNatsCoreSummary.handler';
import { GetNatsCoreSubjectsHandler } from './GetNatsCoreSubjects.handler';

export const CommandHandlers = [RegisterInstanceHandler];

export const QueryHandlers = [
  GetInstanceMetricsHandler,
  GetOverviewHandler,
  GetNatsCoreSummaryHandler,
  GetNatsCoreSubjectsHandler,
];
