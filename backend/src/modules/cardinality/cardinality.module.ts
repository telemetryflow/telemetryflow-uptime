import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { ConfigModule } from '@nestjs/config';
import { CqrsModule } from '@nestjs/cqrs';
import { ApiKeysModule } from '@/modules/api-keys';
import { FilterUsageMinerService } from './application/services/FilterUsageMiner.service';
import { CardinalityProfilerService } from './application/services/CardinalityProfiler.service';
import { CardinalityDdlExecutorService } from './application/services/CardinalityDdlExecutor.service';
import { CardinalityBudgetGuardService } from './application/services/CardinalityBudgetGuard.service';
import { FilterUsageMinerScheduler } from './infrastructure/schedulers/FilterUsageMiner.scheduler';
import { CardinalityProfilerScheduler } from './infrastructure/schedulers/CardinalityProfiler.scheduler';
import { CARDINALITY_READ_REPOSITORY } from './domain/repositories/ICardinalityReadRepository';
import { CARDINALITY_CHANGE_REPOSITORY } from './domain/repositories/ICardinalityChangeRepository';
import { AGENT_DIMENSION_POLICY_REPOSITORY } from './domain/repositories/IAgentDimensionPolicyRepository';
import { CARDINALITY_BUDGET_REPOSITORY } from './domain/repositories/ICardinalityBudgetRepository';
import { CardinalityReadRepository } from './infrastructure/repositories/CardinalityReadRepository';
import { CardinalityChangeRepository } from './infrastructure/repositories/CardinalityChangeRepository';
import { AgentDimensionPolicyRepository } from './infrastructure/repositories/AgentDimensionPolicyRepository';
import { CardinalityBudgetRepository } from './infrastructure/repositories/CardinalityBudgetRepository';
import { CardinalityReadQueryHandlers } from './application/handlers/CardinalityReadHandlers';
import { CardinalityWriteCommandHandlers } from './application/handlers/CardinalityWriteHandlers';
import {
  CardinalityGovernanceCommandHandlers,
  CardinalityGovernanceQueryHandlers,
} from './application/handlers/CardinalityGovernanceHandlers';
import { CardinalityController } from './presentation/controllers/Cardinality.controller';
import { CardinalityGovernanceController } from './presentation/controllers/CardinalityGovernance.controller';
import { AgentPolicyDistributionController } from './presentation/controllers/AgentPolicyDistribution.controller';
import { CardinalityBudgetInterceptor } from './presentation/interceptors/CardinalityBudget.interceptor';
import { TfoApiKeyGuard } from '@/modules/monitoring/agent/presentation/guards/TfoApiKey.guard';

/**
 * Cardinality module — unified cardinality observability & dynamic
 * filter/index tiering.
 *
 * Wave 2: filter-usage miner service + hourly scheduler.
 * Wave 3: read API under `/api/v2/cardinality` (JWT + RBAC).
 * Wave 4: recommendation engine + audited approve/reject.
 * Wave 5: guarded DDL executor + flag-gated query-router.
 * Wave 6 (this): OTLP-edge budget guard (soft/hard + T5 sampling backstop),
 *   agent dimension policy CRUD + versioned rollout + agent-authenticated
 *   distribution channel, and alert integration on budget breach. The
 *   ClickHouse client + default PostgreSQL DataSource are provided globally.
 *
 * NOTE: the OTLP-edge guard's interceptor (`CardinalityBudgetInterceptor`) is
 * exported here; wiring it onto `OtlpIngestController` (registered in
 * app.module.ts) is a one-line `@UseInterceptors` addition reported to the caller
 * rather than forced in this wave.
 */
@Module({
  imports: [ScheduleModule.forRoot(), ConfigModule, CqrsModule, ApiKeysModule],
  controllers: [
    CardinalityController,
    CardinalityGovernanceController,
    AgentPolicyDistributionController,
  ],
  providers: [
    FilterUsageMinerService,
    CardinalityProfilerService,
    CardinalityDdlExecutorService,
    CardinalityBudgetGuardService,
    CardinalityBudgetInterceptor,
    FilterUsageMinerScheduler,
    CardinalityProfilerScheduler,
    TfoApiKeyGuard,
    { provide: CARDINALITY_READ_REPOSITORY, useClass: CardinalityReadRepository },
    { provide: CARDINALITY_CHANGE_REPOSITORY, useClass: CardinalityChangeRepository },
    {
      provide: AGENT_DIMENSION_POLICY_REPOSITORY,
      useClass: AgentDimensionPolicyRepository,
    },
    { provide: CARDINALITY_BUDGET_REPOSITORY, useClass: CardinalityBudgetRepository },
    ...CardinalityReadQueryHandlers,
    ...CardinalityWriteCommandHandlers,
    ...CardinalityGovernanceCommandHandlers,
    ...CardinalityGovernanceQueryHandlers,
  ],
  exports: [
    FilterUsageMinerService,
    CardinalityProfilerService,
    CARDINALITY_READ_REPOSITORY,
    CardinalityBudgetGuardService,
    CardinalityBudgetInterceptor,
  ],
})
export class CardinalityModule {}
