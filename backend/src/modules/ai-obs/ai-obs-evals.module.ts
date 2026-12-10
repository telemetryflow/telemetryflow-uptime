import { Module } from "@nestjs/common";
import { CqrsModule } from "@nestjs/cqrs";
import { LLMModule } from "@/modules/llm/llm.module";
import {
  AI_OBS_EVAL_REPOSITORY,
  AI_OBS_EVAL_SCORES_REPOSITORY,
} from "./domain/repositories/IAiObsEvalRepository";
import { AiObsEvalPgRepository } from "./infrastructure/repositories/AiObsEvalPg.repository";
import { AiObsEvalScoresCHRepository } from "./infrastructure/repositories/AiObsEvalScoresCH.repository";
import { LlmJudgeService } from "./application/services/LlmJudge.service";
import { AiObsEvalCommandHandlers } from "./application/handlers/AiObsEvalCommandHandlers";
import { AiObsEvalQueryHandlers } from "./application/handlers/AiObsEvalQueryHandlers";
import { AiObsEvalsController } from "./presentation/controllers/AiObsEvals.controller";

/**
 * AI Observability — Evals & Datasets (Wave 5).
 *
 * CRUD + query for datasets/examples, evaluations/results and the annotation
 * queue over PostgreSQL, plus the per-example eval-score stream in ClickHouse,
 * plus the LLM-as-a-Judge run orchestrator. Reuses the LLM module's
 * LLMAdapterFactory + provider repository + encryption via LLMModule import.
 *
 * ClickHouseService and the TypeORM DataSource are provided globally, so only
 * CqrsModule + LLMModule need importing here.
 */
@Module({
  imports: [CqrsModule, LLMModule],
  controllers: [AiObsEvalsController],
  providers: [
    { provide: AI_OBS_EVAL_REPOSITORY, useClass: AiObsEvalPgRepository },
    { provide: AI_OBS_EVAL_SCORES_REPOSITORY, useClass: AiObsEvalScoresCHRepository },
    LlmJudgeService,
    ...AiObsEvalCommandHandlers,
    ...AiObsEvalQueryHandlers,
  ],
})
export class AiObsEvalsModule {}
