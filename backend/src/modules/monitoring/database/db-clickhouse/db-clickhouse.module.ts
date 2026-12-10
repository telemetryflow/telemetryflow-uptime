import { Module } from "@nestjs/common";
import { CqrsModule } from "@nestjs/cqrs";
import { TypeOrmModule } from "@nestjs/typeorm";
import { ScheduleModule } from "@nestjs/schedule";
import { DbInventoryModule } from "../db-inventory/db-inventory.module";
import { ClickHouseInstance } from "./domain/entities/clickhouse-instance.entity";
import { DatabaseInstanceEntity } from "../db-inventory/infrastructure/persistence/entities/DatabaseInstance.entity";
import { TypeormClickHouseInstanceRepository } from "./infrastructure/persistence/repositories/typeorm-clickhouse-instance.repository";
import { ClickHouseMetricsRepository } from "./infrastructure/persistence/repositories/clickhouse-metrics.repository";
import { ClickHouseQueriesRepository } from "./infrastructure/persistence/repositories/clickhouse-queries.repository";
import { CreateClickHouseInstanceHandler } from "./application/commands/create-clickhouse-instance.handler";
import { UpdateClickHouseInstanceHandler } from "./application/commands/update-clickhouse-instance.handler";
import { DeleteClickHouseInstanceHandler } from "./application/commands/delete-clickhouse-instance.handler";
import { GetClickHouseInstanceByIdHandler } from "./application/queries/get-clickhouse-instance-by-id.handler";
import { QueryClickHouseInstancesHandler } from "./application/queries/query-clickhouse-instances.handler";
import { QueryClickHouseMetricsHandler } from "./application/queries/query-clickhouse-metrics.handler";
import { QueryClickHouseTablesHandler } from "./application/queries/query-clickhouse-tables.handler";
import { QueryClickHouseReplicationHandler } from "./application/queries/query-clickhouse-replication.handler";
import { QueryClickHouseClusterHandler } from "./application/queries/query-clickhouse-cluster.handler";
import { QueryClickHouseStorageHandler } from "./application/queries/query-clickhouse-storage.handler";
import { QueryClickHouseDictionariesHandler } from "./application/queries/query-clickhouse-dictionaries.handler";
import { QueryClickHouseQueriesHandler } from "./application/queries/query-clickhouse-queries.handler";
import { QueryClickHouseQueryFingerprintHandler } from "./application/queries/query-clickhouse-query-fingerprint.handler";
import { ClickhouseMonitoringController } from "./presentation/controllers/ClickhouseMonitoring.controller";
import { StaleInstanceDetectorScheduler } from "./schedulers/StaleInstanceDetector.scheduler";

const CommandHandlers = [
  CreateClickHouseInstanceHandler,
  UpdateClickHouseInstanceHandler,
  DeleteClickHouseInstanceHandler,
];

const QueryHandlers = [
  GetClickHouseInstanceByIdHandler,
  QueryClickHouseInstancesHandler,
  QueryClickHouseMetricsHandler,
  QueryClickHouseTablesHandler,
  QueryClickHouseReplicationHandler,
  QueryClickHouseClusterHandler,
  QueryClickHouseStorageHandler,
  QueryClickHouseDictionariesHandler,
  QueryClickHouseQueriesHandler,
  QueryClickHouseQueryFingerprintHandler,
];

@Module({
  imports: [
    CqrsModule,
    ScheduleModule.forRoot(),
    DbInventoryModule,
    TypeOrmModule.forFeature([ClickHouseInstance, DatabaseInstanceEntity]),
  ],
  controllers: [ClickhouseMonitoringController],
  providers: [
    ...CommandHandlers,
    ...QueryHandlers,
    TypeormClickHouseInstanceRepository,
    ClickHouseMetricsRepository,
    ClickHouseQueriesRepository,
    StaleInstanceDetectorScheduler,
  ],
  exports: [
    TypeormClickHouseInstanceRepository,
    ClickHouseMetricsRepository,
    ClickHouseQueriesRepository,
  ],
})
export class DbClickhouseModule {}
