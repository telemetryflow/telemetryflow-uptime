import { Module } from "@nestjs/common";
import { CqrsModule } from "@nestjs/cqrs";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AlertingModule } from "../../alerting/alerting.module";

// Entities
import { RemediationPlanEntity } from "./infrastructure/entities/RemediationPlan.entity";
import { RemediationActionEntity } from "./infrastructure/entities/RemediationAction.entity";

// Repository implementations
import { RemediationPlanRepository } from "./infrastructure/repositories/RemediationPlan.repository";
import { RemediationActionRepository } from "./infrastructure/repositories/RemediationAction.repository";

// DI tokens
import { REMEDIATION_PLAN_REPOSITORY } from "./domain/repositories/IRemediationPlanRepository";
import { REMEDIATION_ACTION_REPOSITORY } from "./domain/repositories/IRemediationActionRepository";

// Application services
import { LLMRemediationService } from "./application/services/LLMRemediation.service";
import { RunbookEngineService } from "./application/services/RunbookEngine.service";

// Command handlers
import { GenerateRemediationPlanHandler } from "./application/commands/GenerateRemediationPlan.handler";
import { ApproveRemediationPlanHandler } from "./application/commands/ApproveRemediationPlan.handler";
import { RejectRemediationPlanHandler } from "./application/commands/RejectRemediationPlan.handler";
import { ExecuteRemediationPlanHandler } from "./application/commands/ExecuteRemediationPlan.handler";
import { CompleteRemediationPlanHandler } from "./application/commands/CompleteRemediationPlan.handler";
import { FailRemediationPlanHandler } from "./application/commands/FailRemediationPlan.handler";
import { UpdateActionStatusHandler } from "./application/commands/UpdateActionStatus.handler";

// Query handlers
import { ListRemediationPlansHandler } from "./application/queries/ListRemediationPlans.handler";
import { GetRemediationPlanHandler } from "./application/queries/GetRemediationPlan.handler";
import { GetRemediationStatsHandler } from "./application/queries/GetRemediationStats.handler";

// Event handlers
import { OnAnomalyDetectedHandler } from "./application/event-handlers/OnAnomalyDetected.handler";
import { OnHighRiskPredictedHandler } from "./application/event-handlers/OnHighRiskPredicted.handler";

// Infrastructure services
import { PlanNotificationService } from "./infrastructure/services/PlanNotification.service";

// Controller
import { RemediationPlansController } from "./presentation/controllers/RemediationPlans.controller";

const CommandHandlers = [
  GenerateRemediationPlanHandler,
  ApproveRemediationPlanHandler,
  RejectRemediationPlanHandler,
  ExecuteRemediationPlanHandler,
  CompleteRemediationPlanHandler,
  FailRemediationPlanHandler,
  UpdateActionStatusHandler,
];

const QueryHandlers = [
  ListRemediationPlansHandler,
  GetRemediationPlanHandler,
  GetRemediationStatsHandler,
];

const EventHandlers = [OnAnomalyDetectedHandler, OnHighRiskPredictedHandler];

@Module({
  imports: [
    CqrsModule,
    TypeOrmModule.forFeature([RemediationPlanEntity, RemediationActionEntity]),
    AlertingModule,
  ],
  controllers: [RemediationPlansController],
  providers: [
    // DI bindings
    { provide: REMEDIATION_PLAN_REPOSITORY, useClass: RemediationPlanRepository },
    { provide: REMEDIATION_ACTION_REPOSITORY, useClass: RemediationActionRepository },

    // Infrastructure services
    PlanNotificationService,

    // Application services
    LLMRemediationService,
    RunbookEngineService,

    // CQRS
    ...CommandHandlers,
    ...QueryHandlers,
    ...EventHandlers,
  ],
  exports: [REMEDIATION_PLAN_REPOSITORY, REMEDIATION_ACTION_REPOSITORY, LLMRemediationService],
})
export class CorrectiveMaintenanceModule {}
