import { Module } from "@nestjs/common";
import { CqrsModule } from "@nestjs/cqrs";

// Controllers
import { TracesController, TracesV2Controller } from "./presentation/controllers";

// Auth
import { ApiKeysModule } from "@/modules/api-keys/api-keys.module";

// Repositories
import { TracesClickHouseRepository } from "./infrastructure/persistence";
import { TRACES_REPOSITORY } from "./domain/repositories";

// Application handlers
import { QueryTracesHandler, GetTraceByIdHandler } from "./application";

// Shared services
import { TelemetryTableService } from "../shared/services/TelemetryTable.service";
import { TelemetryGraphService } from "../shared/services/TelemetryGraph.service";
import { TelemetryStatsService } from "../shared/services/TelemetryStats.service";

@Module({
  imports: [CqrsModule, ApiKeysModule],
  controllers: [TracesController, TracesV2Controller],
  providers: [
    TelemetryTableService,
    TelemetryGraphService,
    TelemetryStatsService,
    // Application handlers
    QueryTracesHandler,
    GetTraceByIdHandler,
    // Repositories
    {
      provide: TRACES_REPOSITORY,
      useClass: TracesClickHouseRepository,
    },
  ],
  exports: [TRACES_REPOSITORY, TelemetryTableService, TelemetryGraphService, TelemetryStatsService],
})
export class TracesModule {}
