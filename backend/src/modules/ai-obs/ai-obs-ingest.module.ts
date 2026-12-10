import { Module } from "@nestjs/common";
import { DataMaskingModule } from "@/modules/data-masking/data-masking.module";
import { OpenInferenceNormalizer } from "./application/services/OpenInferenceNormalizer.service";
import { AiObsSpanWriter } from "./infrastructure/writers/AiObsSpanWriter.service";

/**
 * AI Observability — Ingest (Wave 2).
 *
 * Provides the OpenInference attribute normalizer (OTLP path) and the LLM span
 * writer (native first-party emit + normalized OTLP spans). Imported by the
 * modules that own the ingest surfaces:
 *   - AppModule (hosts the OTLP ingest controller)
 *   - LLMModule (native chat/insight span emit)
 *
 * ClickHouseService is global; DataMaskingModule is imported so prompt/completion
 * previews can be masked before persistence (the writer injects it @Optional so
 * ingest still works if masking is unavailable).
 */
@Module({
  imports: [DataMaskingModule],
  providers: [OpenInferenceNormalizer, AiObsSpanWriter],
  exports: [OpenInferenceNormalizer, AiObsSpanWriter],
})
export class AiObsIngestModule {}
