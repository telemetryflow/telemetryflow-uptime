import { Module } from "@nestjs/common";
import { CqrsModule } from "@nestjs/cqrs";
import { TypeOrmModule } from "@nestjs/typeorm";
import { ScheduleModule } from "@nestjs/schedule";
import { AlertingModule } from "@/modules/alerting/alerting.module";

// Entity
import { PredictionModelEntity } from "./infrastructure/entities/PredictionModel.entity";

// Repositories
import { PredictionModelRepository } from "./infrastructure/repositories/PredictionModel.repository";
import { PredictionCHRepository } from "./infrastructure/repositories/PredictionCH.repository";

// DI tokens
import { PREDICTION_MODEL_REPOSITORY } from "./domain/repositories/IPredictionModelRepository";
import { PREDICTION_REPOSITORY } from "./domain/repositories/IPredictionRepository";

// Application services
import { TrendForecastingService } from "./application/services/TrendForecasting.service";
import { HealthScoringService } from "./application/services/HealthScoring.service";
import { LLMPredictionService } from "./application/services/LLMPrediction.service";

// Command handlers
import { CreatePredictionModelHandler } from "./application/commands/CreatePredictionModel.handler";
import { UpdatePredictionModelHandler } from "./application/commands/UpdatePredictionModel.handler";
import { DeletePredictionModelHandler } from "./application/commands/DeletePredictionModel.handler";
import { TogglePredictionModelHandler } from "./application/commands/TogglePredictionModel.handler";
import { RunPredictionModelHandler } from "./application/commands/RunPredictionModel.handler";

// Query handlers
import { ListPredictionModelsHandler } from "./application/queries/ListPredictionModels.handler";
import { GetPredictionModelHandler } from "./application/queries/GetPredictionModel.handler";
import { ListPredictionsHandler } from "./application/queries/ListPredictions.handler";
import { GetPredictionTimelineHandler } from "./application/queries/GetPredictionTimeline.handler";
import { GetHealthScoresHandler } from "./application/queries/GetHealthScores.handler";

// Event handler
import { OnHighRiskPredictedHandler } from "./application/event-handlers/OnHighRiskPredicted.handler";

// Scheduler
import { PredictionEvaluationScheduler } from "./infrastructure/schedulers/PredictionEvaluation.scheduler";

// Controllers
import { PredictionModelsController } from "./presentation/controllers/PredictionModels.controller";
import { PredictionsController } from "./presentation/controllers/Predictions.controller";

// Shared service
import { AIClickHouseQueryService } from "../shared/services/AIClickHouseQuery.service";

const CommandHandlers = [
  CreatePredictionModelHandler,
  UpdatePredictionModelHandler,
  DeletePredictionModelHandler,
  TogglePredictionModelHandler,
  RunPredictionModelHandler,
];

const QueryHandlers = [
  ListPredictionModelsHandler,
  GetPredictionModelHandler,
  ListPredictionsHandler,
  GetPredictionTimelineHandler,
  GetHealthScoresHandler,
];

@Module({
  imports: [
    CqrsModule,
    ScheduleModule.forRoot(),
    TypeOrmModule.forFeature([PredictionModelEntity]),
    AlertingModule,
  ],
  controllers: [PredictionModelsController, PredictionsController],
  providers: [
    // DI bindings
    { provide: PREDICTION_MODEL_REPOSITORY, useClass: PredictionModelRepository },
    { provide: PREDICTION_REPOSITORY, useClass: PredictionCHRepository },

    // Application services
    TrendForecastingService,
    HealthScoringService,
    LLMPredictionService,

    // Shared
    AIClickHouseQueryService,

    // CQRS
    ...CommandHandlers,
    ...QueryHandlers,

    // Scheduler
    PredictionEvaluationScheduler,

    // Event handler
    OnHighRiskPredictedHandler,
  ],
  exports: [
    PREDICTION_MODEL_REPOSITORY,
    PREDICTION_REPOSITORY,
    TrendForecastingService,
    HealthScoringService,
    LLMPredictionService,
  ],
})
export class PredictiveMaintenanceModule {}
