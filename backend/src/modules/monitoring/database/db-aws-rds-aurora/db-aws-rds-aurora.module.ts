import { Module } from "@nestjs/common";
import { CqrsModule } from "@nestjs/cqrs";
import { TypeOrmModule } from "@nestjs/typeorm";
import { ApiKeysModule } from "@/modules/api-keys/api-keys.module";
import { AuroraClusterTopologyEntity } from "./infrastructure/persistence/entities/AuroraClusterTopology.entity";
import { AuroraInstanceStatusEntity } from "./infrastructure/persistence/entities/AuroraInstanceStatus.entity";
import { GlobalDatabaseStatusEntity } from "./infrastructure/persistence/entities/GlobalDatabaseStatus.entity";
import { TypeormAuroraClusterRepository } from "./infrastructure/persistence/repositories/typeorm-aurora-cluster.repository";
import { TypeormAuroraInstanceRepository } from "./infrastructure/persistence/repositories/typeorm-aurora-instance.repository";
import { TypeormGlobalDatabaseRepository } from "./infrastructure/persistence/repositories/typeorm-global-database.repository";
import { AuroraClickHouseService } from "./infrastructure/services/AuroraClickHouse.service";
import { AuroraClusterController } from "./presentation/controllers/AuroraCluster.controller";
import { AuroraMetricsController } from "./presentation/controllers/AuroraMetrics.controller";
import { AuroraPerformanceInsightsController } from "./presentation/controllers/AuroraPerformanceInsights.controller";
import { AuroraServerlessController } from "./presentation/controllers/AuroraServerless.controller";
import { AuroraGlobalController } from "./presentation/controllers/AuroraGlobal.controller";
import { AuroraFeaturesController } from "./presentation/controllers/AuroraFeatures.controller";
import { AuroraIngestController } from "./presentation/controllers/AuroraIngest.controller";
import { AuroraEventsController } from "./presentation/controllers/AuroraEvents.controller";
import {
  RegisterAuroraClusterHandler,
  UpdateAuroraClusterHandler,
  DeregisterAuroraClusterHandler,
  IngestAuroraMetricsHandler,
  SyncAuroraTopologyHandler,
  IngestPerformanceInsightsHandler,
  RecordFailoverEventHandler,
  RecordScalingEventHandler,
  ListAuroraClustersHandler,
  GetAuroraClusterHandler,
  GetClusterTopologyHandler,
  GetAuroraMetricsHandler,
  GetInstanceMetricsHandler,
  GetTopSQLHandler,
  GetWaitEventsHandler,
  GetAcuCapacityHandler,
  GetGlobalDatabaseStatusHandler,
  GetAuroraEventsHandler,
  GetAuroraFeaturesHandler,
} from "./application/handlers";
import { AuroraFailoverDetectedHandler } from "./application/event-handlers/aurora-failover-detected.handler";
import { AuroraScalingEventHandler } from "./application/event-handlers/aurora-scaling-event.handler";
import { AuroraGlobalFailoverHandler } from "./application/event-handlers/aurora-global-failover.handler";

const CommandHandlers = [
  RegisterAuroraClusterHandler,
  UpdateAuroraClusterHandler,
  DeregisterAuroraClusterHandler,
  IngestAuroraMetricsHandler,
  SyncAuroraTopologyHandler,
  IngestPerformanceInsightsHandler,
  RecordFailoverEventHandler,
  RecordScalingEventHandler,
];

const QueryHandlers = [
  ListAuroraClustersHandler,
  GetAuroraClusterHandler,
  GetClusterTopologyHandler,
  GetAuroraMetricsHandler,
  GetInstanceMetricsHandler,
  GetTopSQLHandler,
  GetWaitEventsHandler,
  GetAcuCapacityHandler,
  GetGlobalDatabaseStatusHandler,
  GetAuroraEventsHandler,
  GetAuroraFeaturesHandler,
];

const EventHandlers = [
  AuroraFailoverDetectedHandler,
  AuroraScalingEventHandler,
  AuroraGlobalFailoverHandler,
];

@Module({
  imports: [
    CqrsModule,
    ApiKeysModule,
    TypeOrmModule.forFeature([
      AuroraClusterTopologyEntity,
      AuroraInstanceStatusEntity,
      GlobalDatabaseStatusEntity,
    ]),
  ],
  controllers: [
    AuroraClusterController,
    AuroraMetricsController,
    AuroraPerformanceInsightsController,
    AuroraServerlessController,
    AuroraGlobalController,
    AuroraFeaturesController,
    AuroraIngestController,
    AuroraEventsController,
  ],
  providers: [
    ...CommandHandlers,
    ...QueryHandlers,
    ...EventHandlers,
    TypeormAuroraClusterRepository,
    TypeormAuroraInstanceRepository,
    TypeormGlobalDatabaseRepository,
    AuroraClickHouseService,
  ],
  exports: [
    TypeormAuroraClusterRepository,
    TypeormAuroraInstanceRepository,
    TypeormGlobalDatabaseRepository,
    AuroraClickHouseService,
  ],
})
export class DbAwsRdsAuroraModule {}
