import { Module } from "@nestjs/common";
import { CqrsModule } from "@nestjs/cqrs";
import { CardinalityModule } from "@/modules/cardinality/cardinality.module";
import { AI_OBS_AGENT_REPOSITORY } from "./domain/repositories/IAiObsAgentRepository";
import { AI_OBS_METRICS_REPOSITORY } from "./domain/repositories/IAiObsMetricsRepository";
import { AiObsAgentPgRepository } from "./infrastructure/repositories/AiObsAgentPg.repository";
import { AiObsMetricsCHRepository } from "./infrastructure/repositories/AiObsMetricsCH.repository";
import { AiObsFindingsService } from "./application/services/AiObsFindings.service";
import {
  AiObsAgentQueryHandlers,
  AiObsAgentCommandHandlers,
} from "./application/handlers/AiObsAgentHandlers";
import { AiObsMonitorsController } from "./presentation/controllers/AiObsMonitors.controller";

/**
 * AI Observability — AI Monitors (findings) + Agent Registry (Wave 7).
 *
 * Exposes:
 *   - `/api/v2/ai-obs/monitors/findings` — review-ready finding cards derived
 *     ON READ from the per-model cost/latency anomaly signal (reuses the metrics
 *     ClickHouse repository — no new table).
 *   - `/api/v2/ai-obs/agents` (+ `/:id`, POST, PATCH, PATCH `/:id/deactivate`) —
 *     org-scoped Agent Registry CRUD over the PostgreSQL
 *     `aiobs_registered_agents` table.
 *
 * Read paths require `ai-obs:read`, mutations require `ai-obs:write`; org id is
 * always resolved from the JWT. Imports CardinalityModule because the reused
 * AiObsMetricsCHRepository depends on the cardinality read repository.
 * ClickHouseService + the default PostgreSQL DataSource are provided globally.
 *
 * NOTE (registration): add `AiObsMonitorsModule` to the app module's imports
 * alongside the existing `AiObsMetricsModule`.
 */
@Module({
  imports: [CqrsModule, CardinalityModule],
  controllers: [AiObsMonitorsController],
  providers: [
    { provide: AI_OBS_AGENT_REPOSITORY, useClass: AiObsAgentPgRepository },
    { provide: AI_OBS_METRICS_REPOSITORY, useClass: AiObsMetricsCHRepository },
    AiObsFindingsService,
    ...AiObsAgentQueryHandlers,
    ...AiObsAgentCommandHandlers,
  ],
})
export class AiObsMonitorsModule {}
