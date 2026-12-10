import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScheduleModule } from '@nestjs/schedule';
import { AlertingModule } from '@/modules/alerting/alerting.module';

// Entity
import { DetectionRuleEntity } from './infrastructure/entities/DetectionRule.entity';

// Repository implementations
import { DetectionRuleRepository } from './infrastructure/repositories/DetectionRule.repository';
import { AnomalyEventCHRepository } from './infrastructure/repositories/AnomalyEventCH.repository';
import { BaselineCHRepository } from './infrastructure/repositories/BaselineCH.repository';

// DI tokens
import { DETECTION_RULE_REPOSITORY } from './domain/repositories/IDetectionRuleRepository';
import { ANOMALY_EVENT_REPOSITORY } from './domain/repositories/IAnomalyEventRepository';
import { BASELINE_REPOSITORY } from './domain/repositories/IBaselineRepository';

// Application services
import { StatisticalAnalysisService } from './application/services/StatisticalAnalysis.service';
import { BaselineComputationService } from './application/services/BaselineComputation.service';
import { AnomalyCorrelationService } from './application/services/AnomalyCorrelation.service';
import { LLMAnomalyService } from './application/services/LLMAnomaly.service';

// Command handlers
import { CreateDetectionRuleHandler } from './application/handlers/CreateDetectionRule.handler';
import { UpdateDetectionRuleHandler } from './application/handlers/UpdateDetectionRule.handler';
import { DeleteDetectionRuleHandler } from './application/handlers/DeleteDetectionRule.handler';
import { ToggleDetectionRuleHandler } from './application/handlers/ToggleDetectionRule.handler';
import { TriggerBaselineComputeHandler } from './application/handlers/TriggerBaselineCompute.handler';

// Query handlers
import { ListDetectionRulesHandler } from './application/handlers/ListDetectionRules.handler';
import { GetDetectionRuleHandler } from './application/handlers/GetDetectionRule.handler';
import { ListAnomalyEventsHandler } from './application/handlers/ListAnomalyEvents.handler';
import { GetAnomalyTimelineHandler } from './application/handlers/GetAnomalyTimeline.handler';
import { GetAnomalyStatsHandler } from './application/handlers/GetAnomalyStats.handler';

// Schedulers
import { AnomalyEvaluationScheduler } from './infrastructure/schedulers/AnomalyEvaluation.scheduler';
import { BaselineRefreshScheduler } from './infrastructure/schedulers/BaselineRefresh.scheduler';

// Event handlers
import { OnAnomalyDetectedHandler } from './application/handlers/OnAnomalyDetected.handler';

// Controllers
import { DetectionRulesController } from './presentation/controllers/DetectionRules.controller';
import { AnomalyEventsController } from './presentation/controllers/AnomalyEvents.controller';

// Shared service
import { AIClickHouseQueryService } from '../shared/services/AIClickHouseQuery.service';

const CommandHandlers = [
  CreateDetectionRuleHandler,
  UpdateDetectionRuleHandler,
  DeleteDetectionRuleHandler,
  ToggleDetectionRuleHandler,
  TriggerBaselineComputeHandler,
];

const QueryHandlers = [
  ListDetectionRulesHandler,
  GetDetectionRuleHandler,
  ListAnomalyEventsHandler,
  GetAnomalyTimelineHandler,
  GetAnomalyStatsHandler,
];

@Module({
  imports: [
    CqrsModule,
    ScheduleModule.forRoot(),
    TypeOrmModule.forFeature([DetectionRuleEntity]),
    AlertingModule,
  ],
  controllers: [DetectionRulesController, AnomalyEventsController],
  providers: [
    // DI bindings
    { provide: DETECTION_RULE_REPOSITORY, useClass: DetectionRuleRepository },
    { provide: ANOMALY_EVENT_REPOSITORY, useClass: AnomalyEventCHRepository },
    { provide: BASELINE_REPOSITORY, useClass: BaselineCHRepository },

    // Application services
    StatisticalAnalysisService,
    BaselineComputationService,
    AnomalyCorrelationService,
    LLMAnomalyService,

    // Shared
    AIClickHouseQueryService,

    // CQRS
    ...CommandHandlers,
    ...QueryHandlers,

    // Schedulers
    AnomalyEvaluationScheduler,
    BaselineRefreshScheduler,

    // Event handlers
    OnAnomalyDetectedHandler,
  ],
  exports: [
    DETECTION_RULE_REPOSITORY,
    ANOMALY_EVENT_REPOSITORY,
    BASELINE_REPOSITORY,
    StatisticalAnalysisService,
    AnomalyCorrelationService,
    LLMAnomalyService,
    AIClickHouseQueryService,
  ],
})
export class AnomalyDetectionModule {}
