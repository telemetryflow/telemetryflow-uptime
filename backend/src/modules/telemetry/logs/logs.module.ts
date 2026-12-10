import { Module } from "@nestjs/common";
import { CqrsModule } from "@nestjs/cqrs";

// Controllers
import { LogsController, LogsV2Controller } from "./presentation/controllers";

// Auth
import { ApiKeysModule } from "@/modules/api-keys/api-keys.module";

// Repositories
import { LogsClickHouseRepository } from "./infrastructure/persistence";
import { LOGS_REPOSITORY } from "./domain/repositories";

// Application handlers
import { QueryLogsHandler, GetLogFieldsHandler } from "./application";

// Shared services
import { TelemetryTableService } from "../shared/services/TelemetryTable.service";
import { TelemetryGraphService } from "../shared/services/TelemetryGraph.service";

// Multi-dialect query parsing (registered locally to avoid pulling the heavy
// QueryModule / AgentModule graph into the logs module)
import { QueryParserService } from "@/modules/query/application/services";
import {
  DialectDetector,
  TfqlLexer,
  TfqlParser,
  PromqlParser,
  ElasticParser,
  KafkaqlParser,
  NrqlParser,
  DatadogParser,
  SplunkParser,
} from "@/modules/query/infrastructure/parsers";

@Module({
  imports: [CqrsModule, ApiKeysModule],
  controllers: [LogsController, LogsV2Controller],
  providers: [
    TelemetryTableService,
    TelemetryGraphService,
    // Multi-dialect query parser + its parser dependencies
    QueryParserService,
    DialectDetector,
    TfqlLexer,
    TfqlParser,
    PromqlParser,
    ElasticParser,
    KafkaqlParser,
    NrqlParser,
    DatadogParser,
    SplunkParser,
    // Application handlers
    QueryLogsHandler,
    GetLogFieldsHandler,
    // Repositories
    {
      provide: LOGS_REPOSITORY,
      useClass: LogsClickHouseRepository,
    },
  ],
  exports: [LOGS_REPOSITORY, TelemetryTableService, TelemetryGraphService],
})
export class LogsModule {}
