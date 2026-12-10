import { Module } from "@nestjs/common";
import { CqrsModule } from "@nestjs/cqrs";
import { ScheduleModule } from "@nestjs/schedule";
import { TypeOrmModule } from "@nestjs/typeorm";
import { ClickHouseModule } from "../../../../shared/clickhouse/clickhouse.module";
import { LLMModule } from "../../../llm/llm.module";
import { ApiKeysModule } from "@/modules/api-keys/api-keys.module";
import { DatabaseInstanceEntity } from "./infrastructure/persistence/entities/DatabaseInstance.entity";
import { DatabaseInstanceTagEntity } from "./infrastructure/persistence/entities/DatabaseInstanceTag.entity";

// Domain - injection tokens
import {
  DATABASE_INSTANCE_REPOSITORY,
  POSTGRES_METRICS_REPOSITORY,
  POSTGRES_QUERY_REPOSITORY,
  POSTGRES_TABLE_STATS_REPOSITORY,
} from "./domain/repositories";

// Infrastructure - repositories
import { DatabaseInstanceRepository } from "./infrastructure/persistence/repositories/DatabaseInstanceRepository";
import { PostgresMetricsRepository } from "./infrastructure/persistence/repositories/PostgresMetricsRepository";
import { PostgresQueryRepository } from "./infrastructure/persistence/repositories/PostgresQueryRepository";
import { PostgresTableStatsRepository } from "./infrastructure/persistence/repositories/PostgresTableStatsRepository";

// Infrastructure - services
import { EncryptionAdapter } from "./infrastructure/services/EncryptionAdapter";
import { CredentialEncryptionService } from "../db-inventory/application/services/CredentialEncryption.service";

// Presentation - controllers
import { PostgreSQLMonitoringController, PostgreSQLAgentController } from "./presentation/controllers";

// Application - CQRS handlers
import { CommandHandlers, QueryHandlers } from "./application/handlers";

// Application - schedulers
import { InstanceHealthCheckScheduler } from "./application/schedulers/InstanceHealthCheck.scheduler";
import { StatusSyncScheduler } from "./application/schedulers/StatusSync.scheduler";

@Module({
  imports: [
    CqrsModule,
    ScheduleModule.forRoot(),
    ClickHouseModule,
    LLMModule,
    ApiKeysModule,
    TypeOrmModule.forFeature([
      DatabaseInstanceEntity,
      DatabaseInstanceTagEntity,
    ]),
  ],
  controllers: [PostgreSQLMonitoringController, PostgreSQLAgentController],
  providers: [
    // Encryption
    CredentialEncryptionService,
    EncryptionAdapter,

    // Repository bindings - interface → implementation
    {
      provide: DATABASE_INSTANCE_REPOSITORY,
      useClass: DatabaseInstanceRepository,
    },
    {
      provide: POSTGRES_METRICS_REPOSITORY,
      useClass: PostgresMetricsRepository,
    },
    {
      provide: POSTGRES_QUERY_REPOSITORY,
      useClass: PostgresQueryRepository,
    },
    {
      provide: POSTGRES_TABLE_STATS_REPOSITORY,
      useClass: PostgresTableStatsRepository,
    },

    // Also register concrete classes for direct injection
    DatabaseInstanceRepository,
    PostgresMetricsRepository,
    PostgresQueryRepository,
    PostgresTableStatsRepository,

    // Command & Query Handlers
    ...CommandHandlers,
    ...QueryHandlers,

    // Schedulers
    InstanceHealthCheckScheduler,
    StatusSyncScheduler,
  ],
  exports: [
    // Export injection tokens for use in application layer
    DATABASE_INSTANCE_REPOSITORY,
    POSTGRES_METRICS_REPOSITORY,
    POSTGRES_QUERY_REPOSITORY,
    POSTGRES_TABLE_STATS_REPOSITORY,

    // Export concrete classes
    DatabaseInstanceRepository,
    PostgresMetricsRepository,
    PostgresQueryRepository,
    PostgresTableStatsRepository,
    EncryptionAdapter,

    // Export schedulers for use in other modules if needed
    InstanceHealthCheckScheduler,
    StatusSyncScheduler,
  ],
})
export class DbMonitoringModule {}
