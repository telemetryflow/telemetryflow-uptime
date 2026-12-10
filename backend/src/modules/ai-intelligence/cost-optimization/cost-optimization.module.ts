import { Module } from "@nestjs/common";
import { CqrsModule } from "@nestjs/cqrs";
import { TypeOrmModule } from "@nestjs/typeorm";
import { ScheduleModule } from "@nestjs/schedule";
import { AlertingModule } from "@/modules/alerting/alerting.module";
import { LLMModule } from "@/modules/llm/llm.module";
import { NotificationModule } from "@/modules/notification/notification.module";

// Entities
import { CloudAccountEntity } from "./infrastructure/entities/CloudAccount.entity";
import { CostBudgetEntity } from "./infrastructure/entities/CostBudget.entity";
import { CostRecommendationEntity } from "./infrastructure/entities/CostRecommendation.entity";

// DI tokens
import { CLOUD_ACCOUNT_REPOSITORY } from "./domain/repositories/ICloudAccountRepository";
import { COST_BUDGET_REPOSITORY } from "./domain/repositories/ICostBudgetRepository";
import { COST_DATA_REPOSITORY } from "./domain/repositories/ICostDataRepository";
import { COST_RECOMMENDATION_REPOSITORY } from "./domain/repositories/ICostRecommendationRepository";

// Repository implementations
import { CloudAccountRepository } from "./infrastructure/repositories/CloudAccount.repository";
import { CostBudgetRepository } from "./infrastructure/repositories/CostBudget.repository";
import { CostDataCHRepository } from "./infrastructure/repositories/CostDataCH.repository";
import { CostRecommendationRepository } from "./infrastructure/repositories/CostRecommendation.repository";

// Adapters
import { AwsCostAdapter } from "./infrastructure/adapters/AwsCostAdapter";
import { GcpCostAdapter } from "./infrastructure/adapters/GcpCostAdapter";
import { AzureCostAdapter } from "./infrastructure/adapters/AzureCostAdapter";
import { AlibabaCostAdapter } from "./infrastructure/adapters/AlibabaCostAdapter";
import { HuaweiCostAdapter } from "./infrastructure/adapters/HuaweiCostAdapter";
import { DigitalOceanCostAdapter } from "./infrastructure/adapters/DigitalOceanCostAdapter";
import { CloudCostAdapterFactory } from "./infrastructure/adapters/CloudCostAdapterFactory";

// Application services
import { CostAggregationService } from "./application/services/CostAggregation.service";
import { BudgetTrackingService } from "./application/services/BudgetTracking.service";
import { LLMCostAnalysisService } from "./application/services/LLMCostAnalysis.service";

// Command handlers
import { CreateCloudAccountHandler } from "./application/commands/CreateCloudAccount.handler";
import { UpdateCloudAccountHandler } from "./application/commands/UpdateCloudAccount.handler";
import { DeleteCloudAccountHandler } from "./application/commands/DeleteCloudAccount.handler";
import { TestCloudConnectionHandler } from "./application/commands/TestCloudConnection.handler";
import { TriggerCostSyncHandler } from "./application/commands/TriggerCostSync.handler";
import { CreateCostBudgetHandler } from "./application/commands/CreateCostBudget.handler";
import { UpdateCostBudgetHandler } from "./application/commands/UpdateCostBudget.handler";
import { DeleteCostBudgetHandler } from "./application/commands/DeleteCostBudget.handler";
import { GenerateRecommendationsHandler } from "./application/commands/GenerateRecommendations.handler";
import { UpdateRecommendationStatusHandler } from "./application/commands/UpdateRecommendationStatus.handler";

// Query handlers
import { ListCloudAccountsHandler } from "./application/queries/ListCloudAccounts.handler";
import { GetCloudAccountHandler } from "./application/queries/GetCloudAccount.handler";
import { GetCostBreakdownHandler } from "./application/queries/GetCostBreakdown.handler";
import { GetCostTrendHandler } from "./application/queries/GetCostTrend.handler";
import { GetCostByProviderHandler } from "./application/queries/GetCostByProvider.handler";
import { GetTopServicesHandler } from "./application/queries/GetTopServices.handler";
import { ListCostBudgetsHandler } from "./application/queries/ListCostBudgets.handler";
import { GetCostBudgetHandler } from "./application/queries/GetCostBudget.handler";
import { GetBudgetStatusHandler } from "./application/queries/GetBudgetStatus.handler";
import { ListCostRecommendationsHandler } from "./application/queries/ListCostRecommendations.handler";
import { GetCostRecommendationHandler } from "./application/queries/GetCostRecommendation.handler";

// Schedulers
import { CostSyncScheduler } from "./infrastructure/schedulers/CostSync.scheduler";
import { BudgetEvaluationScheduler } from "./infrastructure/schedulers/BudgetEvaluation.scheduler";

// Controllers
import { CloudAccountsController } from "./presentation/controllers/CloudAccounts.controller";
import { CostAnalysisController } from "./presentation/controllers/CostAnalysis.controller";
import { CostBudgetsController } from "./presentation/controllers/CostBudgets.controller";
import { CostRecommendationsController } from "./presentation/controllers/CostRecommendations.controller";

// Shared
import { AIClickHouseQueryService } from "../shared/services/AIClickHouseQuery.service";

const CommandHandlers = [
  CreateCloudAccountHandler,
  UpdateCloudAccountHandler,
  DeleteCloudAccountHandler,
  TestCloudConnectionHandler,
  TriggerCostSyncHandler,
  CreateCostBudgetHandler,
  UpdateCostBudgetHandler,
  DeleteCostBudgetHandler,
  GenerateRecommendationsHandler,
  UpdateRecommendationStatusHandler,
];

const QueryHandlers = [
  ListCloudAccountsHandler,
  GetCloudAccountHandler,
  GetCostBreakdownHandler,
  GetCostTrendHandler,
  GetCostByProviderHandler,
  GetTopServicesHandler,
  ListCostBudgetsHandler,
  GetCostBudgetHandler,
  GetBudgetStatusHandler,
  ListCostRecommendationsHandler,
  GetCostRecommendationHandler,
];

@Module({
  imports: [
    CqrsModule,
    ScheduleModule.forRoot(),
    TypeOrmModule.forFeature([
      CloudAccountEntity,
      CostBudgetEntity,
      CostRecommendationEntity,
    ]),
    AlertingModule,
    NotificationModule,
    LLMModule,
  ],
  controllers: [
    CloudAccountsController,
    CostAnalysisController,
    CostBudgetsController,
    CostRecommendationsController,
  ],
  providers: [
    // DI bindings
    { provide: CLOUD_ACCOUNT_REPOSITORY, useClass: CloudAccountRepository },
    { provide: COST_BUDGET_REPOSITORY, useClass: CostBudgetRepository },
    { provide: COST_DATA_REPOSITORY, useClass: CostDataCHRepository },
    {
      provide: COST_RECOMMENDATION_REPOSITORY,
      useClass: CostRecommendationRepository,
    },

    // Adapters
    AwsCostAdapter,
    GcpCostAdapter,
    AzureCostAdapter,
    AlibabaCostAdapter,
    HuaweiCostAdapter,
    DigitalOceanCostAdapter,
    CloudCostAdapterFactory,

    // Application services
    CostAggregationService,
    BudgetTrackingService,
    LLMCostAnalysisService,

    // Shared
    AIClickHouseQueryService,

    // CQRS
    ...CommandHandlers,
    ...QueryHandlers,

    // Schedulers
    CostSyncScheduler,
    BudgetEvaluationScheduler,
  ],
  exports: [
    CLOUD_ACCOUNT_REPOSITORY,
    COST_BUDGET_REPOSITORY,
    COST_DATA_REPOSITORY,
    COST_RECOMMENDATION_REPOSITORY,
    CostAggregationService,
    BudgetTrackingService,
    LLMCostAnalysisService,
    AIClickHouseQueryService,
  ],
})
export class CostOptimizationModule {}
