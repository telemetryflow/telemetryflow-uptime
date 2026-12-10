import { RegisterInstanceHandler } from './RegisterInstance.handler';
import { GetOverviewHandler } from './GetOverview.handler';
import { GetInstanceMetricsHandler } from './GetInstanceMetrics.handler';
import { GetStreamsHandler } from './GetStreams.handler';
import { GetConsumersHandler } from './GetConsumers.handler';
import { GetNatsJetstreamSummaryHandler } from './GetNatsJetstreamSummary.handler';
import { GetNatsJetstreamStreamsHandler } from './GetNatsJetstreamStreams.handler';
import { GetNatsJetstreamConsumersHandler } from './GetNatsJetstreamConsumers.handler';

export const CommandHandlers = [RegisterInstanceHandler];
export const QueryHandlers = [
  GetOverviewHandler,
  GetInstanceMetricsHandler,
  GetStreamsHandler,
  GetConsumersHandler,
  GetNatsJetstreamSummaryHandler,
  GetNatsJetstreamStreamsHandler,
  GetNatsJetstreamConsumersHandler,
];

export {
  RegisterInstanceHandler,
  GetOverviewHandler,
  GetInstanceMetricsHandler,
  GetStreamsHandler,
  GetConsumersHandler,
  GetNatsJetstreamSummaryHandler,
  GetNatsJetstreamStreamsHandler,
  GetNatsJetstreamConsumersHandler,
};
