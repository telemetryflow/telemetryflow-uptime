import { Module } from "@nestjs/common";
import { CqrsModule } from "@nestjs/cqrs";
import { TypeOrmModule } from "@nestjs/typeorm";
import { MongoInstanceEntity } from "./domain/entities/mongo-instance.entity";
import { MongoReplicaSetEntity } from "./domain/entities/mongo-replica-set.entity";
import { TypeormMongoInstanceRepository } from "./infrastructure/persistence/repositories/MongoInstanceRepository";
import { TypeormMongoReplicaSetRepository } from "./infrastructure/persistence/repositories/MongoReplicaSetRepository";
import { MongoMetricsRepository } from "./infrastructure/persistence/repositories/MongoMetricsRepository";
import { MongodbCommunityMonitoringController } from "./presentation/controllers/MongodbCommunityMonitoring.controller";
import {
  QueryMongoInstancesHandler,
  QueryMongoInstanceByIdHandler,
  QueryMongoMetricsHandler,
  QueryMongoInstanceStatusHandler,
  QueryMongoReplicaSetsHandler,
  QueryMongoReplicaSetStatusHandler,
  QueryMongoOplogHandler,
  QueryMongoShardingOverviewHandler,
  QueryMongoShardingChunksHandler,
  QueryMongoSlowQueriesHandler,
  QueryMongoFingerprintsHandler,
  QueryMongoCollectionsHandler,
  QueryMongoCollectionIndexesHandler,
  QueryMongoWiredTigerHandler,
  QueryMongoSummaryHandler,
} from "./application/queries/handlers";
import {
  SyncMongoInstanceHandler,
  AnalyzeMongoQueryHandler,
  AnalyzeMongoCollectionHandler,
} from "./application/commands";

const CommandHandlers = [
  SyncMongoInstanceHandler,
  AnalyzeMongoQueryHandler,
  AnalyzeMongoCollectionHandler,
];

const QueryHandlers = [
  QueryMongoInstancesHandler,
  QueryMongoInstanceByIdHandler,
  QueryMongoMetricsHandler,
  QueryMongoInstanceStatusHandler,
  QueryMongoReplicaSetsHandler,
  QueryMongoReplicaSetStatusHandler,
  QueryMongoOplogHandler,
  QueryMongoShardingOverviewHandler,
  QueryMongoShardingChunksHandler,
  QueryMongoSlowQueriesHandler,
  QueryMongoFingerprintsHandler,
  QueryMongoCollectionsHandler,
  QueryMongoCollectionIndexesHandler,
  QueryMongoWiredTigerHandler,
  QueryMongoSummaryHandler,
];

@Module({
  imports: [
    CqrsModule,
    TypeOrmModule.forFeature([MongoInstanceEntity, MongoReplicaSetEntity]),
  ],
  controllers: [MongodbCommunityMonitoringController],
  providers: [
    ...CommandHandlers,
    ...QueryHandlers,
    TypeormMongoInstanceRepository,
    TypeormMongoReplicaSetRepository,
    MongoMetricsRepository,
  ],
  exports: [
    TypeormMongoInstanceRepository,
    TypeormMongoReplicaSetRepository,
    MongoMetricsRepository,
  ],
})
export class DbMongodbCommunityModule {}
