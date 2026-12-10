import { Module } from "@nestjs/common";
import { CqrsModule } from "@nestjs/cqrs";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AtlasConnectionEntity } from "./domain/entities/atlas-connection.entity";
import { AtlasClusterEntity } from "./domain/entities/atlas-cluster.entity";
import { AtlasCollectionScheduleEntity } from "./domain/entities/atlas-collection-schedule.entity";
import { TypeormAtlasConnectionRepository } from "./infrastructure/persistence/repositories/TypeormAtlasConnectionRepository";
import { TypeormAtlasClusterRepository } from "./infrastructure/persistence/repositories/TypeormAtlasClusterRepository";
import { TypeormAtlasCollectionScheduleRepository } from "./infrastructure/persistence/repositories/TypeormAtlasCollectionScheduleRepository";
import { AtlasMetricsClickhouseRepository } from "./infrastructure/persistence/repositories/AtlasMetricsClickhouseRepository";
import { AtlasQueriesClickhouseRepository } from "./infrastructure/persistence/repositories/AtlasQueriesClickhouseRepository";
import { AtlasEncryptionService } from "./infrastructure/encryption/AtlasEncryptionService";
import { MongodbAtlasMonitoringController } from "./presentation/controllers/MongodbAtlasMonitoring.controller";
import {
  RegisterAtlasConnectionHandler,
  UpdateAtlasConnectionHandler,
  DeleteAtlasConnectionHandler,
  TestAtlasConnectionHandler,
  SyncAtlasClustersHandler,
} from "./application/commands";
import {
  ListAtlasConnectionsHandler,
  GetAtlasConnectionHandler,
  GetClusterMetricsHandler,
  GetSlowQueriesHandler,
  GetAtlasAlertsHandler,
  GetBackupSnapshotsHandler,
  GetOverviewStatsHandler,
} from "./application/queries";
import {
  ATLAS_CONNECTION_REPOSITORY,
  IAtlasConnectionRepository,
} from "./domain/repositories/atlas-connection.repository.interface";
import {
  ATLAS_CLUSTER_REPOSITORY,
  IAtlasClusterRepository,
} from "./domain/repositories/atlas-cluster.repository.interface";
import {
  ATLAS_COLLECTION_SCHEDULE_REPOSITORY,
  IAtlasCollectionScheduleRepository,
} from "./domain/repositories/atlas-collection-schedule.repository.interface";

const CommandHandlers = [
  RegisterAtlasConnectionHandler,
  UpdateAtlasConnectionHandler,
  DeleteAtlasConnectionHandler,
  TestAtlasConnectionHandler,
  SyncAtlasClustersHandler,
];

const QueryHandlers = [
  ListAtlasConnectionsHandler,
  GetAtlasConnectionHandler,
  GetClusterMetricsHandler,
  GetSlowQueriesHandler,
  GetAtlasAlertsHandler,
  GetBackupSnapshotsHandler,
  GetOverviewStatsHandler,
];

@Module({
  imports: [
    CqrsModule,
    TypeOrmModule.forFeature([
      AtlasConnectionEntity,
      AtlasClusterEntity,
      AtlasCollectionScheduleEntity,
    ]),
  ],
  controllers: [MongodbAtlasMonitoringController],
  providers: [
    ...CommandHandlers,
    ...QueryHandlers,
    AtlasEncryptionService,
    AtlasMetricsClickhouseRepository,
    AtlasQueriesClickhouseRepository,
    {
      provide: ATLAS_CONNECTION_REPOSITORY,
      useClass: TypeormAtlasConnectionRepository,
    },
    {
      provide: ATLAS_CLUSTER_REPOSITORY,
      useClass: TypeormAtlasClusterRepository,
    },
    {
      provide: ATLAS_COLLECTION_SCHEDULE_REPOSITORY,
      useClass: TypeormAtlasCollectionScheduleRepository,
    },
  ],
  exports: [
    AtlasEncryptionService,
    AtlasMetricsClickhouseRepository,
    AtlasQueriesClickhouseRepository,
  ],
})
export class DbMongodbAtlasModule {}
