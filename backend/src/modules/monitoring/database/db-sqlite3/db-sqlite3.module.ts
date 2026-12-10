import { Module } from "@nestjs/common";
import { CqrsModule } from "@nestjs/cqrs";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Sqlite3DatabaseEntity } from "./infrastructure/persistence/entities/Sqlite3Database.entity";
import { Sqlite3TablesCatalogEntity } from "./infrastructure/persistence/entities/Sqlite3TablesCatalog.entity";
import { Sqlite3IndexesCatalogEntity } from "./infrastructure/persistence/entities/Sqlite3IndexesCatalog.entity";
import { TypeormSqlite3DatabaseRepository } from "./infrastructure/persistence/repositories/typeorm-sqlite3-database.repository";
import { TypeormSqlite3TablesCatalogRepository } from "./infrastructure/persistence/repositories/typeorm-sqlite3-tables-catalog.repository";
import { TypeormSqlite3IndexesCatalogRepository } from "./infrastructure/persistence/repositories/typeorm-sqlite3-indexes-catalog.repository";
import { Sqlite3ClickHouseService } from "./infrastructure/services/Sqlite3ClickHouse.service";
import {
  SyncSqliteDatabaseHandler,
  SyncSqliteMetricsHandler,
  TriggerIntegrityCheckHandler,
  UpdateSqliteDatabaseHandler,
  DeleteSqliteDatabaseHandler,
  QuerySqliteDatabasesHandler,
  GetSqliteDatabaseHandler,
  GetSqliteMetricsHandler,
  GetSqliteTablesHandler,
  GetSqlitePragmasHandler,
  GetSqliteIntegrityHandler,
  GetSqliteLocksHandler,
  GetSqliteOverviewHandler,
} from "./application/handlers";
import { Sqlite3MonitoringController } from "./presentation/controllers/Sqlite3Monitoring.controller";

const CommandHandlers = [
  SyncSqliteDatabaseHandler,
  SyncSqliteMetricsHandler,
  TriggerIntegrityCheckHandler,
  UpdateSqliteDatabaseHandler,
  DeleteSqliteDatabaseHandler,
];

const QueryHandlers = [
  QuerySqliteDatabasesHandler,
  GetSqliteDatabaseHandler,
  GetSqliteMetricsHandler,
  GetSqliteTablesHandler,
  GetSqlitePragmasHandler,
  GetSqliteIntegrityHandler,
  GetSqliteLocksHandler,
  GetSqliteOverviewHandler,
];

@Module({
  imports: [
    CqrsModule,
    TypeOrmModule.forFeature([
      Sqlite3DatabaseEntity,
      Sqlite3TablesCatalogEntity,
      Sqlite3IndexesCatalogEntity,
    ]),
  ],
  controllers: [Sqlite3MonitoringController],
  providers: [
    ...CommandHandlers,
    ...QueryHandlers,
    TypeormSqlite3DatabaseRepository,
    TypeormSqlite3TablesCatalogRepository,
    TypeormSqlite3IndexesCatalogRepository,
    Sqlite3ClickHouseService,
  ],
  exports: [
    TypeormSqlite3DatabaseRepository,
    TypeormSqlite3TablesCatalogRepository,
    TypeormSqlite3IndexesCatalogRepository,
    Sqlite3ClickHouseService,
  ],
})
export class DbSqlite3Module {}
