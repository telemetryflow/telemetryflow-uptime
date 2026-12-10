import { Module } from "@nestjs/common";
import { CqrsModule } from "@nestjs/cqrs";
import { ScheduleModule } from "@nestjs/schedule";
import { TypeOrmModule } from "@nestjs/typeorm";
import { ClickHouseModule } from "../../../../shared/clickhouse/clickhouse.module";
import { TsdbInstanceEntity } from "./infrastructure/persistence/entities/TsdbInstance.entity";
import { TsdbHypertableSnapshotEntity } from "./infrastructure/persistence/entities/TsdbHypertableSnapshot.entity";
import { TsdbJobSnapshotEntity } from "./infrastructure/persistence/entities/TsdbJobSnapshot.entity";

// Repositories
import { TsdbInstanceRepository } from "./infrastructure/persistence/repositories/TsdbInstanceRepository";
import { TsdbMetricsRepository } from "./infrastructure/persistence/repositories/TsdbMetricsRepository";

// Domain injection tokens
import {
  TSDB_INSTANCE_REPOSITORY,
  TSDB_METRICS_REPOSITORY,
} from "./domain/repositories/tokens";

// Command handlers
import { RegisterTsdbInstanceHandler } from "./application/handlers/RegisterTsdbInstance.handler";
import { UpdateTsdbInstanceHandler } from "./application/handlers/UpdateTsdbInstance.handler";
import { DeregisterTsdbInstanceHandler } from "./application/handlers/DeregisterTsdbInstance.handler";
import { SyncTsdbMetricsHandler } from "./application/handlers/SyncTsdbMetrics.handler";

// Query handlers
import { GetTsdbInstanceHandler } from "./application/handlers/GetTsdbInstance.handler";
import { ListTsdbInstancesHandler } from "./application/handlers/ListTsdbInstances.handler";
import { GetTsdbInstanceMetricsHandler } from "./application/handlers/GetTsdbInstanceMetrics.handler";
import { ListHypertablesHandler } from "./application/handlers/ListHypertables.handler";
import { GetHypertableChunksHandler } from "./application/handlers/GetHypertableChunks.handler";
import { ListContinuousAggregatesHandler } from "./application/handlers/ListContinuousAggregates.handler";
import { GetCompressionStatsHandler } from "./application/handlers/GetCompressionStats.handler";
import { GetRetentionPoliciesHandler } from "./application/handlers/GetRetentionPolicies.handler";
import { ListJobsHandler } from "./application/handlers/ListJobs.handler";
import { GetJobHistoryHandler } from "./application/handlers/GetJobHistory.handler";
import { GetDataNodesHandler } from "./application/handlers/GetDataNodes.handler";
import { GetTsdbStatsHandler } from "./application/handlers/GetTsdbStats.handler";

// Presentation
import { TimescaledbMonitoringController } from "./presentation/controllers/TimescaleDBMonitoring.controller";

// Schedulers
import { StaleTsdbInstanceDetectorScheduler } from "./schedulers/StaleTsdbInstanceDetector.scheduler";
import { TsdbAlertEvaluationScheduler } from "./schedulers/TsdbAlertEvaluation.scheduler";

const CommandHandlers = [
  RegisterTsdbInstanceHandler,
  UpdateTsdbInstanceHandler,
  DeregisterTsdbInstanceHandler,
  SyncTsdbMetricsHandler,
];

const QueryHandlers = [
  GetTsdbInstanceHandler,
  ListTsdbInstancesHandler,
  GetTsdbInstanceMetricsHandler,
  ListHypertablesHandler,
  GetHypertableChunksHandler,
  ListContinuousAggregatesHandler,
  GetCompressionStatsHandler,
  GetRetentionPoliciesHandler,
  ListJobsHandler,
  GetJobHistoryHandler,
  GetDataNodesHandler,
  GetTsdbStatsHandler,
];

@Module({
  imports: [
    CqrsModule,
    ScheduleModule.forRoot(),
    ClickHouseModule,
    TypeOrmModule.forFeature([
      TsdbInstanceEntity,
      TsdbHypertableSnapshotEntity,
      TsdbJobSnapshotEntity,
    ]),
  ],
  controllers: [TimescaledbMonitoringController],
  providers: [
    // Repositories
    {
      provide: TSDB_INSTANCE_REPOSITORY,
      useClass: TsdbInstanceRepository,
    },
    {
      provide: TSDB_METRICS_REPOSITORY,
      useClass: TsdbMetricsRepository,
    },
    // Concrete classes for direct injection
    TsdbInstanceRepository,
    TsdbMetricsRepository,
    // Handlers
    ...CommandHandlers,
    ...QueryHandlers,
    // Schedulers
    StaleTsdbInstanceDetectorScheduler,
    TsdbAlertEvaluationScheduler,
  ],
  exports: [
    TSDB_INSTANCE_REPOSITORY,
    TSDB_METRICS_REPOSITORY,
    TsdbInstanceRepository,
    TsdbMetricsRepository,
  ],
})
export class DbTimescaledbModule {}
