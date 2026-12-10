// Command Handlers
export * from './RegisterInstance.handler';
export * from './UpdateInstance.handler';
export * from './DeregisterInstance.handler';
export * from './TestConnection.handler';
export * from './SyncMetrics.handler';
export * from './AnalyzeQuery.handler';
export * from './AnalyzeVacuum.handler';
export * from './AnalyzeIndexes.handler';

// Query Handlers
export * from './GetInstance.handler';
export * from './ListInstances.handler';
export * from './GetInstanceMetrics.handler';
export * from './GetInstanceQueries.handler';
export * from './GetQueryDetail.handler';
export * from './GetQueryExplain.handler';
export * from './GetTableStats.handler';
export * from './GetIndexStats.handler';
export * from './GetVacuumStatus.handler';
export * from './GetReplicationStatus.handler';
export * from './GetLockInfo.handler';
export * from './GetOverview.handler';

import { RegisterInstanceHandler } from './RegisterInstance.handler';
import { UpdateInstanceHandler } from './UpdateInstance.handler';
import { DeregisterInstanceHandler } from './DeregisterInstance.handler';
import { TestConnectionHandler } from './TestConnection.handler';
import { SyncMetricsHandler } from './SyncMetrics.handler';
import { AnalyzeQueryHandler } from './AnalyzeQuery.handler';
import { AnalyzeVacuumHandler } from './AnalyzeVacuum.handler';
import { AnalyzeIndexesHandler } from './AnalyzeIndexes.handler';

import { GetInstanceHandler } from './GetInstance.handler';
import { ListInstancesHandler } from './ListInstances.handler';
import { GetInstanceMetricsHandler } from './GetInstanceMetrics.handler';
import { GetInstanceQueriesHandler } from './GetInstanceQueries.handler';
import { GetQueryDetailHandler } from './GetQueryDetail.handler';
import { GetQueryExplainHandler } from './GetQueryExplain.handler';
import { GetTableStatsHandler } from './GetTableStats.handler';
import { GetIndexStatsHandler } from './GetIndexStats.handler';
import { GetVacuumStatusHandler } from './GetVacuumStatus.handler';
import { GetReplicationStatusHandler } from './GetReplicationStatus.handler';
import { GetLockInfoHandler } from './GetLockInfo.handler';
import { GetOverviewHandler } from './GetOverview.handler';

export const CommandHandlers = [
  RegisterInstanceHandler,
  UpdateInstanceHandler,
  DeregisterInstanceHandler,
  TestConnectionHandler,
  SyncMetricsHandler,
  AnalyzeQueryHandler,
  AnalyzeVacuumHandler,
  AnalyzeIndexesHandler,
];

export const QueryHandlers = [
  GetInstanceHandler,
  ListInstancesHandler,
  GetInstanceMetricsHandler,
  GetInstanceQueriesHandler,
  GetQueryDetailHandler,
  GetQueryExplainHandler,
  GetTableStatsHandler,
  GetIndexStatsHandler,
  GetVacuumStatusHandler,
  GetReplicationStatusHandler,
  GetLockInfoHandler,
  GetOverviewHandler,
];
