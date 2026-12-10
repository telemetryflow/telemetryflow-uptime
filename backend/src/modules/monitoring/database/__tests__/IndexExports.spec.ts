import * as dynamoSchedulers from '../db-aws-dynamodb/application/schedulers/index';
import * as dynamoDomain from '../db-aws-dynamodb/domain/index';
import * as dynamoAggregates from '../db-aws-dynamodb/domain/aggregates/index';
import * as dynamoEntities from '../db-aws-dynamodb/domain/entities/index';
import * as dynamoRepos from '../db-aws-dynamodb/domain/repositories/index';
import * as dynamoVo from '../db-aws-dynamodb/domain/value-objects/index';
import * as dynamoEvents from '../db-aws-dynamodb/domain/events/index';

import * as auroraDomain from '../db-aws-rds-aurora/domain/index';
import * as auroraAggregates from '../db-aws-rds-aurora/domain/aggregates/index';
import * as auroraEntities from '../db-aws-rds-aurora/domain/entities/index';
import * as auroraRepos from '../db-aws-rds-aurora/domain/repositories/index';
import * as auroraVo from '../db-aws-rds-aurora/domain/value-objects/index';

import * as rdsMysqlAggregates from '../db-aws-rds-mysql/domain/aggregates/index';
import * as rdsMysqlEvents from '../db-aws-rds-mysql/domain/events/index';

import * as rdsPgCommands from '../db-aws-rds-postgresql/application/commands/index';
import * as rdsPgQueries from '../db-aws-rds-postgresql/application/queries/index';

import * as chAggregates from '../db-clickhouse/domain/aggregates/index';
import * as chVo from '../db-clickhouse/domain/value-objects/index';

import * as invAggregates from '../db-inventory/domain/aggregates/index';
import * as invEntities from '../db-inventory/domain/entities/index';
import * as invRepos from '../db-inventory/domain/repositories/index';

import * as mysqlHandlers from '../db-mysql/application/handlers/index';
import * as mysqlQueries from '../db-mysql/application/queries/index';
import * as mysqlAggregates from '../db-mysql/domain/aggregates/index';
import * as mysqlEntities from '../db-mysql/domain/entities/index';
import * as mysqlDto from '../db-mysql/presentation/dto/index';

import * as pgHandlers from '../db-postgresql/application/handlers/index';
import * as pgSchedulers from '../db-postgresql/application/schedulers/index';
import * as pgDomain from '../db-postgresql/domain/index';
import * as pgAggregates from '../db-postgresql/domain/aggregates/index';
import * as pgEntities from '../db-postgresql/domain/entities/index';
import * as pgVo from '../db-postgresql/domain/value-objects/index';
import * as pgControllers from '../db-postgresql/presentation/controllers/index';

import * as sqliteCommands from '../db-sqlite3/application/commands/index';
import * as sqliteHandlers from '../db-sqlite3/application/handlers/index';
import * as sqliteQueries from '../db-sqlite3/application/queries/index';
import * as sqliteDomain from '../db-sqlite3/domain/index';
import * as sqliteEntities from '../db-sqlite3/domain/entities/index';
import * as sqliteRepos from '../db-sqlite3/domain/repositories/index';
import * as sqliteVo from '../db-sqlite3/domain/value-objects/index';

import * as tsAggregates from '../db-timescaledb/domain/aggregates/index';
import * as tsEntities from '../db-timescaledb/domain/entities/index';
import * as tsVo from '../db-timescaledb/domain/value-objects/index';

describe('Index Exports', () => {
  describe('db-aws-dynamodb', () => {
    it('application/schedulers/index - should export schedulers', () => {
      expect(dynamoSchedulers.DynamoDBMetricsScheduler).toBeDefined();
      expect(dynamoSchedulers.DynamoDBMetadataScheduler).toBeDefined();
      expect(dynamoSchedulers.DynamoDBAlertEvaluatorScheduler).toBeDefined();
    });

    it('domain/index - should re-export domain modules', () => {
      expect(dynamoDomain.DynamoDBTable).toBeDefined();
    });

    it('domain/aggregates/index - should export DynamoDBTable', () => {
      expect(dynamoAggregates.DynamoDBTable).toBeDefined();
    });

    it('domain/entities/index - should export alert rule entities', () => {
      expect(dynamoEntities.DynamoDBAlertRule).toBeDefined();
      expect(dynamoEntities.AlertRuleState).toBeDefined();
      expect(dynamoEntities.AlertRuleType).toBeDefined();
      expect(dynamoEntities.AlertSeverity).toBeDefined();
      expect(dynamoEntities.AlertOperator).toBeDefined();
    });

    it('domain/repositories/index - should export repository tokens', () => {
      expect(dynamoRepos.DYNAMODB_TABLE_REPOSITORY).toBeDefined();
      expect(dynamoRepos.DYNAMODB_ALERT_RULE_REPOSITORY).toBeDefined();
      expect(dynamoRepos.DYNAMODB_METRICS_REPOSITORY).toBeDefined();
      expect(dynamoRepos.DYNAMODB_METADATA_REPOSITORY).toBeDefined();
      expect(dynamoRepos.DYNAMODB_CONTRIBUTOR_INSIGHTS_REPOSITORY).toBeDefined();
    });

    it('domain/value-objects/index - should export value objects', () => {
      expect(dynamoVo.TableCapacity).toBeDefined();
      expect(dynamoVo.GSIConfig).toBeDefined();
      expect(dynamoVo.ReplicaStatus).toBeDefined();
      expect(dynamoVo.StreamConfig).toBeDefined();
    });

    it('domain/events/index - should export domain events', () => {
      expect(dynamoEvents.DynamoDBTableConfigChangedEvent).toBeDefined();
      expect(dynamoEvents.DynamoDBBillingModeChangedEvent).toBeDefined();
      expect(dynamoEvents.DynamoDBReplicationLagEvent).toBeDefined();
      expect(dynamoEvents.DynamoDBCapacityWarningEvent).toBeDefined();
      expect(dynamoEvents.DynamoDBThrottleSpikeEvent).toBeDefined();
    });
  });

  describe('db-aws-rds-aurora', () => {
    it('domain/index - should re-export domain modules', () => {
      expect(auroraDomain.AuroraCluster).toBeDefined();
    });

    it('domain/aggregates/index - should export AuroraCluster', () => {
      expect(auroraAggregates.AuroraCluster).toBeDefined();
    });

    it('domain/entities/index - should export entities', () => {
      expect(auroraEntities.AuroraInstance).toBeDefined();
      expect(auroraEntities.GlobalDatabase).toBeDefined();
    });

    it('domain/repositories/index - should export repository tokens', () => {
      expect(auroraRepos.AURORA_CLUSTER_REPOSITORY).toBeDefined();
      expect(auroraRepos.AURORA_INSTANCE_REPOSITORY).toBeDefined();
      expect(auroraRepos.AURORA_METRICS_CH_REPOSITORY).toBeDefined();
      expect(auroraRepos.AURORA_QUERIES_CH_REPOSITORY).toBeDefined();
      expect(auroraRepos.AURORA_EVENTS_CH_REPOSITORY).toBeDefined();
    });

    it('domain/value-objects/index - should export value objects', () => {
      expect(auroraVo.ClusterEndpoint).toBeDefined();
      expect(auroraVo.InstanceRole).toBeDefined();
      expect(auroraVo.InstanceRoleEnum).toBeDefined();
      expect(auroraVo.ACUCapacity).toBeDefined();
      expect(auroraVo.ReplicationLag).toBeDefined();
    });
  });

  describe('db-aws-rds-mysql', () => {
    it('domain/aggregates/index - should export RdsMysqlInstanceAggregate', () => {
      expect(rdsMysqlAggregates.RdsMysqlInstanceAggregate).toBeDefined();
    });

    it('domain/events/index - should export domain events', () => {
      expect(rdsMysqlEvents.InstanceRegisteredEvent).toBeDefined();
      expect(rdsMysqlEvents.InstanceStatusChangedEvent).toBeDefined();
      expect(rdsMysqlEvents.CredentialValidatedEvent).toBeDefined();
      expect(rdsMysqlEvents.ReplicaLagExceededEvent).toBeDefined();
      expect(rdsMysqlEvents.StorageAutoscaleDetectedEvent).toBeDefined();
    });
  });

  describe('db-aws-rds-postgresql', () => {
    it('application/commands/index - should export commands', () => {
      expect(rdsPgCommands.CreateCredentialCommand).toBeDefined();
      expect(rdsPgCommands.UpdateCredentialCommand).toBeDefined();
      expect(rdsPgCommands.DeleteCredentialCommand).toBeDefined();
      expect(rdsPgCommands.ValidateCredentialCommand).toBeDefined();
      expect(rdsPgCommands.RegisterInstanceCommand).toBeDefined();
      expect(rdsPgCommands.UpdateInstanceCommand).toBeDefined();
      expect(rdsPgCommands.DeleteInstanceCommand).toBeDefined();
      expect(rdsPgCommands.RefreshInstanceMetadataCommand).toBeDefined();
      expect(rdsPgCommands.IngestCloudwatchMetricsCommand).toBeDefined();
      expect(rdsPgCommands.IngestEnhancedMonitoringCommand).toBeDefined();
      expect(rdsPgCommands.IngestPerformanceInsightsCommand).toBeDefined();
      expect(rdsPgCommands.IngestRdsEventsCommand).toBeDefined();
      expect(rdsPgCommands.IngestPgLogCommand).toBeDefined();
      expect(rdsPgCommands.IngestAgentMetricsCommand).toBeDefined();
      expect(rdsPgCommands.AiAnalysisCommand).toBeDefined();
    });

    it('application/queries/index - should export queries', () => {
      expect(rdsPgQueries.GetCredentialsQuery).toBeDefined();
      expect(rdsPgQueries.GetCredentialByIdQuery).toBeDefined();
      expect(rdsPgQueries.GetInstancesQuery).toBeDefined();
      expect(rdsPgQueries.GetInstanceByIdQuery).toBeDefined();
      expect(rdsPgQueries.DiscoverInstancesQuery).toBeDefined();
      expect(rdsPgQueries.GetReplicasQuery).toBeDefined();
      expect(rdsPgQueries.GetMetricsQuery).toBeDefined();
      expect(rdsPgQueries.GetQueriesQuery).toBeDefined();
      expect(rdsPgQueries.GetSlowQueriesQuery).toBeDefined();
      expect(rdsPgQueries.GetEventsQuery).toBeDefined();
      expect(rdsPgQueries.GetPerformanceInsightsQuery).toBeDefined();
      expect(rdsPgQueries.GetOverviewQuery).toBeDefined();
    });
  });

  describe('db-clickhouse', () => {
    it('domain/aggregates/index - should export ClickHouseInstance', () => {
      expect(chAggregates.ClickHouseInstance).toBeDefined();
    });

    it('domain/value-objects/index - should export value objects', () => {
      expect(chVo.InstanceId).toBeDefined();
      expect(chVo.InstanceStatus).toBeDefined();
      expect(chVo.ConnectionConfig).toBeDefined();
    });
  });

  describe('db-inventory', () => {
    it('domain/aggregates/index - should export DatabaseInstance', () => {
      expect(invAggregates.DatabaseInstance).toBeDefined();
    });

    it('domain/entities/index - should export entities', () => {
      expect(invEntities.InstanceTag).toBeDefined();
      expect(invEntities.MonitoringRule).toBeDefined();
    });

    it('domain/repositories/index - should export repository tokens and interfaces', () => {
      expect(invRepos.DATABASE_INSTANCE_REPOSITORY).toBeDefined();
      expect(invRepos.INSTANCE_TAG_REPOSITORY).toBeDefined();
      expect(invRepos.MONITORING_RULE_REPOSITORY).toBeDefined();
      expect(invRepos.INVENTORY_EVENT_REPOSITORY).toBeDefined();
    });
  });

  describe('db-mysql', () => {
    it('application/handlers/index - should export handlers', () => {
      expect(mysqlHandlers.GetQueryCacheMetricsHandler).toBeDefined();
      expect(mysqlHandlers.GetAriaMetricsHandler).toBeDefined();
      expect(mysqlHandlers.GetColumnStoreMetricsHandler).toBeDefined();
      expect(mysqlHandlers.GetSpiderMetricsHandler).toBeDefined();
      expect(mysqlHandlers.GetThreadPoolMetricsHandler).toBeDefined();
      expect(mysqlHandlers.GetReplicationChannelsHandler).toBeDefined();
      expect(mysqlHandlers.GetUserStatsHandler).toBeDefined();
      expect(mysqlHandlers.GetQueryResponseTimeHandler).toBeDefined();
      expect(mysqlHandlers.GetPXCStatusHandler).toBeDefined();
      expect(mysqlHandlers.GetPerconaThreadPoolHandler).toBeDefined();
      expect(mysqlHandlers.GetXtraBackupMetricsHandler).toBeDefined();
      expect(mysqlHandlers.GetAuditMetricsHandler).toBeDefined();
      expect(mysqlHandlers.GetPerconaUserStatsHandler).toBeDefined();
      expect(mysqlHandlers.RegisterInstanceHandler).toBeDefined();
      expect(mysqlHandlers.UpdateInstanceHandler).toBeDefined();
      expect(mysqlHandlers.DeregisterInstanceHandler).toBeDefined();
      expect(mysqlHandlers.GetInstanceHandler).toBeDefined();
      expect(mysqlHandlers.ListInstancesHandler).toBeDefined();
      expect(mysqlHandlers.GetInstanceMetricsHandler).toBeDefined();
      expect(mysqlHandlers.GetInstanceMetricsSummaryHandler).toBeDefined();
      expect(mysqlHandlers.ListQueryDigestsHandler).toBeDefined();
      expect(mysqlHandlers.GetQueryDigestDetailHandler).toBeDefined();
      expect(mysqlHandlers.GetSlowQueryLogHandler).toBeDefined();
      expect(mysqlHandlers.GetSchemaOverviewHandler).toBeDefined();
      expect(mysqlHandlers.GetTableDetailsHandler).toBeDefined();
      expect(mysqlHandlers.GetReplicationStatusHandler).toBeDefined();
      expect(mysqlHandlers.GetInstanceStatsHandler).toBeDefined();
    });

    it('application/queries/index - should export queries', () => {
      expect(mysqlQueries.GetQueryCacheMetricsQuery).toBeDefined();
      expect(mysqlQueries.GetAriaMetricsQuery).toBeDefined();
      expect(mysqlQueries.GetColumnStoreMetricsQuery).toBeDefined();
      expect(mysqlQueries.GetSpiderMetricsQuery).toBeDefined();
      expect(mysqlQueries.GetThreadPoolMetricsQuery).toBeDefined();
      expect(mysqlQueries.GetReplicationChannelsQuery).toBeDefined();
      expect(mysqlQueries.GetUserStatsQuery).toBeDefined();
    });

    it('domain/aggregates/index - should export DatabaseInstance', () => {
      expect(mysqlAggregates.DatabaseInstance).toBeDefined();
    });

    it('domain/entities/index - should export entities', () => {
      expect(mysqlEntities.MonitoringRule).toBeDefined();
      expect(mysqlEntities.QueryDigest).toBeDefined();
    });

    it('presentation/dto/index - should export DTOs', () => {
      expect(mysqlDto.QueryCacheMetricsResponseDto).toBeDefined();
      expect(mysqlDto.AriaMetricsResponseDto).toBeDefined();
      expect(mysqlDto.ColumnStoreMetricsResponseDto).toBeDefined();
      expect(mysqlDto.SpiderMetricsResponseDto).toBeDefined();
      expect(mysqlDto.ThreadPoolMetricsResponseDto).toBeDefined();
      expect(mysqlDto.ReplicationChannelsResponseDto).toBeDefined();
      expect(mysqlDto.UserStatsResponseDto).toBeDefined();
      expect(mysqlDto.QueryResponseTimeResponseDto).toBeDefined();
      expect(mysqlDto.PXCStatusResponseDto).toBeDefined();
      expect(mysqlDto.PerconaThreadPoolResponseDto).toBeDefined();
      expect(mysqlDto.XtraBackupMetricsResponseDto).toBeDefined();
      expect(mysqlDto.AuditMetricsResponseDto).toBeDefined();
      expect(mysqlDto.PerconaUserStatsResponseDto).toBeDefined();
    });
  });

  describe('db-postgresql', () => {
    it('application/handlers/index - should export handlers and arrays', () => {
      expect(pgHandlers.RegisterInstanceHandler).toBeDefined();
      expect(pgHandlers.UpdateInstanceHandler).toBeDefined();
      expect(pgHandlers.DeregisterInstanceHandler).toBeDefined();
      expect(pgHandlers.TestConnectionHandler).toBeDefined();
      expect(pgHandlers.SyncMetricsHandler).toBeDefined();
      expect(pgHandlers.AnalyzeQueryHandler).toBeDefined();
      expect(pgHandlers.AnalyzeVacuumHandler).toBeDefined();
      expect(pgHandlers.AnalyzeIndexesHandler).toBeDefined();
      expect(pgHandlers.GetInstanceHandler).toBeDefined();
      expect(pgHandlers.ListInstancesHandler).toBeDefined();
      expect(pgHandlers.GetInstanceMetricsHandler).toBeDefined();
      expect(pgHandlers.GetInstanceQueriesHandler).toBeDefined();
      expect(pgHandlers.GetQueryDetailHandler).toBeDefined();
      expect(pgHandlers.GetQueryExplainHandler).toBeDefined();
      expect(pgHandlers.GetTableStatsHandler).toBeDefined();
      expect(pgHandlers.GetIndexStatsHandler).toBeDefined();
      expect(pgHandlers.GetVacuumStatusHandler).toBeDefined();
      expect(pgHandlers.GetReplicationStatusHandler).toBeDefined();
      expect(pgHandlers.GetLockInfoHandler).toBeDefined();
      expect(pgHandlers.GetOverviewHandler).toBeDefined();
      expect(pgHandlers.CommandHandlers).toBeDefined();
      expect(pgHandlers.CommandHandlers).toBeInstanceOf(Array);
      expect(pgHandlers.QueryHandlers).toBeDefined();
      expect(pgHandlers.QueryHandlers).toBeInstanceOf(Array);
    });

    it('application/schedulers/index - should export schedulers', () => {
      expect(pgSchedulers.InstanceHealthCheckScheduler).toBeDefined();
      expect(pgSchedulers.StatusSyncScheduler).toBeDefined();
    });

    it('domain/index - should re-export all domain modules', () => {
      expect(pgDomain.InstanceId).toBeDefined();
      expect(pgDomain.DatabaseInstance).toBeDefined();
    });

    it('domain/aggregates/index - should export DatabaseInstance', () => {
      expect(pgAggregates.DatabaseInstance).toBeDefined();
    });

    it('domain/entities/index - should export entities', () => {
      expect(pgEntities.QueryFingerprint).toBeDefined();
      expect(pgEntities.VacuumStatus).toBeDefined();
      expect(pgEntities.ReplicationSlot).toBeDefined();
      expect(pgEntities.TableStats).toBeDefined();
    });

    it('domain/value-objects/index - should export value objects', () => {
      expect(pgVo.InstanceId).toBeDefined();
      expect(pgVo.ConnectionConfig).toBeDefined();
      expect(pgVo.CollectionConfig).toBeDefined();
      expect(pgVo.InstanceStatus).toBeDefined();
      expect(pgVo.InstanceStatusEnum).toBeDefined();
      expect(pgVo.MetricNamespace).toBeDefined();
      expect(pgVo.PG_METRIC_PREFIX).toBeDefined();
    });

    it('presentation/controllers/index - should export controller', () => {
      expect(pgControllers.PostgreSQLMonitoringController).toBeDefined();
    });
  });

  describe('db-sqlite3', () => {
    it('application/commands/index - should export commands', () => {
      expect(sqliteCommands.SyncSqliteDatabaseCommand).toBeDefined();
      expect(sqliteCommands.SyncSqliteMetricsCommand).toBeDefined();
      expect(sqliteCommands.TriggerIntegrityCheckCommand).toBeDefined();
      expect(sqliteCommands.UpdateSqliteDatabaseCommand).toBeDefined();
      expect(sqliteCommands.DeleteSqliteDatabaseCommand).toBeDefined();
    });

    it('application/handlers/index - should export handlers', () => {
      expect(sqliteHandlers.SyncSqliteDatabaseHandler).toBeDefined();
      expect(sqliteHandlers.SyncSqliteMetricsHandler).toBeDefined();
      expect(sqliteHandlers.TriggerIntegrityCheckHandler).toBeDefined();
      expect(sqliteHandlers.UpdateSqliteDatabaseHandler).toBeDefined();
      expect(sqliteHandlers.DeleteSqliteDatabaseHandler).toBeDefined();
      expect(sqliteHandlers.QuerySqliteDatabasesHandler).toBeDefined();
      expect(sqliteHandlers.GetSqliteDatabaseHandler).toBeDefined();
      expect(sqliteHandlers.GetSqliteMetricsHandler).toBeDefined();
      expect(sqliteHandlers.GetSqliteTablesHandler).toBeDefined();
      expect(sqliteHandlers.GetSqlitePragmasHandler).toBeDefined();
      expect(sqliteHandlers.GetSqliteIntegrityHandler).toBeDefined();
      expect(sqliteHandlers.GetSqliteLocksHandler).toBeDefined();
      expect(sqliteHandlers.GetSqliteOverviewHandler).toBeDefined();
    });

    it('application/queries/index - should export queries', () => {
      expect(sqliteQueries.QuerySqliteDatabasesQuery).toBeDefined();
      expect(sqliteQueries.GetSqliteDatabaseQuery).toBeDefined();
      expect(sqliteQueries.GetSqliteMetricsQuery).toBeDefined();
      expect(sqliteQueries.GetSqliteTablesQuery).toBeDefined();
      expect(sqliteQueries.GetSqlitePragmasQuery).toBeDefined();
      expect(sqliteQueries.GetSqliteIntegrityQuery).toBeDefined();
      expect(sqliteQueries.GetSqliteLocksQuery).toBeDefined();
    });

    it('domain/index - should re-export domain modules', () => {
      expect(sqliteDomain.Sqlite3Database).toBeDefined();
    });

    it('domain/entities/index - should export entities', () => {
      expect(sqliteEntities.Sqlite3Database).toBeDefined();
      expect(sqliteEntities.Sqlite3TableCatalog).toBeDefined();
      expect(sqliteEntities.Sqlite3IndexCatalog).toBeDefined();
    });

    it('domain/repositories/index - should export repository interfaces and symbol', () => {
      expect(sqliteRepos.SQLITE3_DATABASE_REPOSITORY).toBeDefined();
    });

    it('domain/value-objects/index - should export value objects', () => {
      expect(sqliteVo.Sqlite3InstanceStatus).toBeDefined();
    });
  });

  describe('db-timescaledb', () => {
    it('domain/aggregates/index - should export TsdbInstance', () => {
      expect(tsAggregates.TsdbInstance).toBeDefined();
    });

    it('domain/entities/index - should export entities', () => {
      expect(tsEntities.HypertableSnapshot).toBeDefined();
      expect(tsEntities.JobSnapshot).toBeDefined();
    });

    it('domain/value-objects/index - should export value objects', () => {
      expect(tsVo.TsdbInstanceId).toBeDefined();
      expect(tsVo.InstanceStatus).toBeDefined();
      expect(tsVo.JobStatus).toBeDefined();
    });
  });
});
