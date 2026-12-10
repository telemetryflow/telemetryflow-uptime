import { Module } from "@nestjs/common";
import { CqrsModule } from "@nestjs/cqrs";
import { TypeOrmModule } from "@nestjs/typeorm";
import { ScheduleModule } from "@nestjs/schedule";
import { ClickHouseModule } from "../../../../shared/clickhouse/clickhouse.module";
import { DatabaseInstanceEntity } from "./infrastructure/persistence/entities/DatabaseInstance.entity";
import { DatabaseMonitoringRuleEntity } from "./infrastructure/persistence/entities/DatabaseMonitoringRule.entity";
import { DatabaseInstanceRepository } from "./infrastructure/persistence/repositories/DatabaseInstanceRepository";
import { MonitoringRuleRepository } from "./infrastructure/persistence/repositories/MonitoringRuleRepository";
import { MySQLMetricsRepository } from "./infrastructure/persistence/repositories/MySQLMetricsRepository";
import { MySQLMetricsService } from "./application/services/MySQLMetrics.service";
import { QueryAnalyticsService } from "./application/services/QueryAnalytics.service";
import { SchemaMonitoringService } from "./application/services/SchemaMonitoring.service";
import { PasswordEncryptionService } from "./application/services/PasswordEncryption.service";
import { MariaDBMetricsService } from "./application/services/MariaDBMetrics.service";
import { MariaDBUserStatsService } from "./application/services/MariaDBUserStats.service";
import { ColumnStoreStorageService } from "./application/services/ColumnStoreStorage.service";
import { PerconaMetricsService } from "./application/services/PerconaMetrics.service";
import { PerconaUserStatsService } from "./application/services/PerconaUserStats.service";
import { MySQLMonitoringController } from "./presentation/controllers/MySQLMonitoring.controller";
import { MariaDBMonitoringController } from "./presentation/controllers/MariaDBMonitoring.controller";
import { PerconaMonitoringController } from "./presentation/controllers/PerconaMonitoring.controller";
import { AlertEvaluationScheduler } from "./schedulers/AlertEvaluation.scheduler";
import { StaleInstanceDetectorScheduler } from "./schedulers/StaleInstanceDetector.scheduler";
import {
  // MariaDB handlers
  GetQueryCacheMetricsHandler,
  GetAriaMetricsHandler,
  GetColumnStoreMetricsHandler,
  GetSpiderMetricsHandler,
  GetThreadPoolMetricsHandler,
  GetReplicationChannelsHandler,
  GetUserStatsHandler,
  // Percona handlers
  GetQueryResponseTimeHandler,
  GetPXCStatusHandler,
  GetPerconaThreadPoolHandler,
  GetXtraBackupMetricsHandler,
  GetAuditMetricsHandler,
  GetPerconaUserStatsHandler,
  // Core MySQL handlers
  RegisterInstanceHandler,
  UpdateInstanceHandler,
  DeregisterInstanceHandler,
  GetInstanceHandler,
  ListInstancesHandler,
  GetInstanceMetricsHandler,
  GetInstanceMetricsSummaryHandler,
  ListQueryDigestsHandler,
  GetQueryDigestDetailHandler,
  GetSlowQueryLogHandler,
  GetSchemaOverviewHandler,
  GetTableDetailsHandler,
  GetReplicationStatusHandler,
  GetInstanceStatsHandler,
} from "./application/handlers/index";

const MariaDBHandlers = [
  GetQueryCacheMetricsHandler,
  GetAriaMetricsHandler,
  GetColumnStoreMetricsHandler,
  GetSpiderMetricsHandler,
  GetThreadPoolMetricsHandler,
  GetReplicationChannelsHandler,
  GetUserStatsHandler,
];

const PerconaHandlers = [
  GetQueryResponseTimeHandler,
  GetPXCStatusHandler,
  GetPerconaThreadPoolHandler,
  GetXtraBackupMetricsHandler,
  GetAuditMetricsHandler,
  GetPerconaUserStatsHandler,
];

const CoreHandlers = [
  RegisterInstanceHandler,
  UpdateInstanceHandler,
  DeregisterInstanceHandler,
  GetInstanceHandler,
  ListInstancesHandler,
  GetInstanceMetricsHandler,
  GetInstanceMetricsSummaryHandler,
  ListQueryDigestsHandler,
  GetQueryDigestDetailHandler,
  GetSlowQueryLogHandler,
  GetSchemaOverviewHandler,
  GetTableDetailsHandler,
  GetReplicationStatusHandler,
  GetInstanceStatsHandler,
];

@Module({
  imports: [
    CqrsModule,
    ScheduleModule.forRoot(),
    ClickHouseModule,
    TypeOrmModule.forFeature([
      DatabaseInstanceEntity,
      DatabaseMonitoringRuleEntity,
    ]),
  ],
  controllers: [
    MySQLMonitoringController,
    MariaDBMonitoringController,
    PerconaMonitoringController,
  ],
  providers: [
    // Repositories
    DatabaseInstanceRepository,
    MonitoringRuleRepository,
    MySQLMetricsRepository,
    // Services
    MySQLMetricsService,
    QueryAnalyticsService,
    SchemaMonitoringService,
    PasswordEncryptionService,
    MariaDBMetricsService,
    MariaDBUserStatsService,
    ColumnStoreStorageService,
    PerconaMetricsService,
    PerconaUserStatsService,
    // Handlers
    ...MariaDBHandlers,
    ...PerconaHandlers,
    ...CoreHandlers,
    // Schedulers
    AlertEvaluationScheduler,
    StaleInstanceDetectorScheduler,
  ],
  exports: [
    MySQLMetricsService,
    QueryAnalyticsService,
    MariaDBMetricsService,
    MariaDBUserStatsService,
    ColumnStoreStorageService,
    PerconaMetricsService,
    PerconaUserStatsService,
  ],
})
export class DbMySQLModule {}
