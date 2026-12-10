import { Module } from "@nestjs/common";
import { CqrsModule } from "@nestjs/cqrs";
import { CardinalityModule } from "@/modules/cardinality/cardinality.module";
import { AI_OBS_METRICS_REPOSITORY } from "./domain/repositories/IAiObsMetricsRepository";
import { AiObsMetricsCHRepository } from "./infrastructure/repositories/AiObsMetricsCH.repository";
import { AiObsMetricsQueryHandlers } from "./application/handlers/AiObsMetricsHandlers";
import { AiObsMetricsController } from "./presentation/controllers/AiObsMetrics.controller";

/**
 * AI Observability — LLM Metrics Dashboard API.
 *
 * Exposes the aggregate metrics read surface under `/api/v2/ai-obs/metrics`
 * (timeseries / models / token-details / annotation-scores /
 * attribute-cardinality / anomalies) over the ClickHouse `llm_traces` /
 * `llm_spans` / `llm_eval_scores` stores and the PostgreSQL `aiobs_annotations`
 * table. Read-only, org-scoped, JWT + `ai-obs:read` guarded.
 *
 * Imports CardinalityModule to REUSE its read repository (no duplicated
 * cardinality SQL) for the attribute cost-driver panel — the AI-Obs ↔
 * Cardinality bridge. ClickHouseService and the default PostgreSQL DataSource
 * are provided globally.
 *
 * NOTE (registration): add `AiObsMetricsModule` to the app module's imports
 * alongside the existing `AiObsReadModule`.
 */
@Module({
  imports: [CqrsModule, CardinalityModule],
  controllers: [AiObsMetricsController],
  providers: [
    { provide: AI_OBS_METRICS_REPOSITORY, useClass: AiObsMetricsCHRepository },
    ...AiObsMetricsQueryHandlers,
  ],
})
export class AiObsMetricsModule {}
