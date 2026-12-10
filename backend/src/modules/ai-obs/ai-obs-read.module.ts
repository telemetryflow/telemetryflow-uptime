import { Module } from "@nestjs/common";
import { CqrsModule } from "@nestjs/cqrs";
import { AI_OBS_READ_REPOSITORY } from "./domain/repositories/IAiObsReadRepository";
import { AiObsReadCHRepository } from "./infrastructure/repositories/AiObsReadCH.repository";
import { AiObsReadQueryHandlers } from "./application/handlers/AiObsReadHandlers";
import { AiObsController } from "./presentation/controllers/AiObs.controller";

/**
 * AI Observability — Read API (Wave 3).
 *
 * Exposes the APM-parity read surface under `/api/v2/ai-obs`
 * (overview / traces / trace detail / trace spans) over the ClickHouse
 * `llm_traces` / `llm_spans` tables. Read-only, org-scoped, JWT + RBAC guarded.
 *
 * ClickHouseService is provided globally, so no explicit import is needed here.
 */
@Module({
  imports: [CqrsModule],
  controllers: [AiObsController],
  providers: [
    { provide: AI_OBS_READ_REPOSITORY, useClass: AiObsReadCHRepository },
    ...AiObsReadQueryHandlers,
  ],
})
export class AiObsReadModule {}
