import { Module } from "@nestjs/common";
import { CqrsModule } from "@nestjs/cqrs";

// Controllers
import { MetricsController, MetricsV2Controller } from "./presentation/controllers";
import { TelemetryStatusController } from "../shared/presentation/controllers/TelemetryStatus.controller";

// Auth
import { ApiKeysModule } from "@/modules/api-keys/api-keys.module";

// Repositories
import { MetricsClickHouseRepository } from "./infrastructure/persistence";
import { METRICS_REPOSITORY } from "./domain/repositories";

// Application handlers
import { QueryMetricsHandler, GetMetricNamesHandler } from "./application";

// Services
import { DbPostgresMetricRouter, DbUniversalMetricRouter } from "./infrastructure/services";

// Shared services
import { TelemetryStatsService } from "../shared/services/TelemetryStats.service";
import { TelemetryTableService } from "../shared/services/TelemetryTable.service";
import { TelemetryGraphService } from "../shared/services/TelemetryGraph.service";

// Cross-module: db-monitoring (for routing db.postgresql.* metrics)
import { DbMonitoringModule } from "@/modules/monitoring/database/db-postgresql/db-postgresql.module";

@Module({
  imports: [CqrsModule, ApiKeysModule, DbMonitoringModule],
  controllers: [MetricsController, MetricsV2Controller, TelemetryStatusController],
  providers: [
    TelemetryStatsService,
    TelemetryTableService,
    TelemetryGraphService,
    // Application handlers
    QueryMetricsHandler,
    GetMetricNamesHandler,
    // Repositories
    {
      provide: METRICS_REPOSITORY,
      useClass: MetricsClickHouseRepository,
    },
    // Metric routing
    DbPostgresMetricRouter,
    DbUniversalMetricRouter,
  ],
  exports: [METRICS_REPOSITORY, TelemetryStatsService, TelemetryTableService, TelemetryGraphService, DbPostgresMetricRouter, DbUniversalMetricRouter],
})
export class MetricsModule {}
