import { Module } from "@nestjs/common";
import { LLMModule } from "@/modules/llm";
import { LogsModule } from "@/modules/telemetry/logs/logs.module";
import { AiObsIngestModule } from "./ai-obs-ingest.module";
import { PlaygroundRunnerService } from "./application/services/PlaygroundRunner.service";
import { AiObsPlaygroundController } from "./presentation/controllers/AiObsPlayground.controller";

/**
 * AI Observability — LLM Playground (Wave 6).
 *
 * Exposes `POST /api/v2/ai-obs/playground/run` — side-by-side model comparison
 * that reuses the BYOLLM invocation path (LLMAdapterFactory + LLMProvider
 * repository + encryption service, imported from LLMModule) and emits each run
 * as an ai-obs span via AiObsSpanWriter (from AiObsIngestModule) so Playground
 * activity appears in traces/metrics. Each run is ALSO emitted as a platform
 * LOG record (best-effort) via the first-party logs repository exported by
 * LogsModule, so Playground AI usage shows up in the Logs signal too.
 */
@Module({
  imports: [LLMModule, AiObsIngestModule, LogsModule],
  controllers: [AiObsPlaygroundController],
  providers: [PlaygroundRunnerService],
})
export class AiObsPlaygroundModule {}
