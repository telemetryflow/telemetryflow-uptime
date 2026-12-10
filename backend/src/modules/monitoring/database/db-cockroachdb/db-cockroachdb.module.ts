import { Module } from "@nestjs/common";
import { CqrsModule } from "@nestjs/cqrs";
import { TypeOrmModule } from "@nestjs/typeorm";
import { DbInventoryModule } from "../db-inventory/db-inventory.module";
import { CockroachDBInstance } from "./domain/entities/cockroachdb-instance.entity";
import { TypeormCockroachdbInstanceRepository } from "./infrastructure/persistence/repositories/typeorm-cockroachdb-instance.repository";
import { CockroachdbMetricsRepository } from "./infrastructure/persistence/repositories/cockroachdb-metrics.repository";
import { CockroachdbQueriesRepository } from "./infrastructure/persistence/repositories/cockroachdb-queries.repository";
import { CreateCockroachdbInstanceHandler } from "./application/commands/create-cockroachdb-instance.handler";
import { UpdateCockroachdbInstanceHandler } from "./application/commands/update-cockroachdb-instance.handler";
import { DeleteCockroachdbInstanceHandler } from "./application/commands/delete-cockroachdb-instance.handler";
import { SyncCockroachdbInstanceHandler } from "./application/commands/sync-cockroachdb-instance.handler";
import { GetCockroachdbInstanceByIdHandler } from "./application/queries/get-cockroachdb-instance-by-id.handler";
import { QueryCockroachdbInstancesHandler } from "./application/queries/query-cockroachdb-instances.handler";
import { QueryCockroachdbMetricsHandler } from "./application/queries/query-cockroachdb-metrics.handler";
import { QueryCockroachdbQueriesHandler } from "./application/queries/query-cockroachdb-queries.handler";
import { QueryCockroachdbQueryFingerprintHandler } from "./application/queries/query-cockroachdb-query-fingerprint.handler";
import { QueryCockroachdbContentionHandler } from "./application/queries/query-cockroachdb-contention.handler";
import { QueryCockroachdbRangeHeatmapHandler } from "./application/queries/query-cockroachdb-range-heatmap.handler";
import { CockroachdbMonitoringController } from "./presentation/controllers/CockroachdbMonitoring.controller";

const CommandHandlers = [
  CreateCockroachdbInstanceHandler,
  UpdateCockroachdbInstanceHandler,
  DeleteCockroachdbInstanceHandler,
  SyncCockroachdbInstanceHandler,
];

const QueryHandlers = [
  GetCockroachdbInstanceByIdHandler,
  QueryCockroachdbInstancesHandler,
  QueryCockroachdbMetricsHandler,
  QueryCockroachdbQueriesHandler,
  QueryCockroachdbQueryFingerprintHandler,
  QueryCockroachdbContentionHandler,
  QueryCockroachdbRangeHeatmapHandler,
];

@Module({
  imports: [
    CqrsModule,
    DbInventoryModule,
    TypeOrmModule.forFeature([CockroachDBInstance]),
  ],
  controllers: [CockroachdbMonitoringController],
  providers: [
    ...CommandHandlers,
    ...QueryHandlers,
    TypeormCockroachdbInstanceRepository,
    CockroachdbMetricsRepository,
    CockroachdbQueriesRepository,
  ],
  exports: [
    TypeormCockroachdbInstanceRepository,
    CockroachdbMetricsRepository,
    CockroachdbQueriesRepository,
  ],
})
export class DbCockroachdbModule {}
