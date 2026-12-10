import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

/**
 * AI Observability — LLM span token-detail columns (additive).
 *
 * Adds fine-grained token accounting columns to `${database}.llm_spans` so the
 * LLM Metrics Dashboard can render the "prompt token details" (input / cache /
 * audio) and "completion token details" (output / reasoning / audio) panels.
 *
 * These columns are NOT part of the MergeTree ORDER BY sort key
 * (organization_id, trace_id, span_id, timestamp), so `ALTER TABLE ... ADD
 * COLUMN IF NOT EXISTS` is safe and idempotent on the live table (no key
 * rewrite, no CANNOT_UPDATE_COLUMN). Existing rows default to 0.
 *
 * Sourced from OpenInference / OTel GenAI usage-detail attributes
 * (e.g. gen_ai.usage.cache_read_input_tokens, gen_ai.usage.reasoning_tokens,
 * llm.token_count.prompt_details.*, llm.token_count.completion_details.*) by the
 * OpenInferenceNormalizer; default 0 when the producer does not emit them.
 */
export class AddLlmSpanTokenDetailColumns1725100000050 extends BaseClickHouseMigration {
  name = "AddLlmSpanTokenDetailColumns1725100000050";
  moduleName = "ai-obs";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Adding token-detail columns to llm_spans...");
    await this.addColumnIfNotExists(
      client,
      database,
      "llm_spans",
      "prompt_cached_tokens",
      "UInt32 DEFAULT 0",
    );
    await this.addColumnIfNotExists(
      client,
      database,
      "llm_spans",
      "prompt_audio_tokens",
      "UInt32 DEFAULT 0",
    );
    await this.addColumnIfNotExists(
      client,
      database,
      "llm_spans",
      "completion_reasoning_tokens",
      "UInt32 DEFAULT 0",
    );
    await this.addColumnIfNotExists(
      client,
      database,
      "llm_spans",
      "completion_audio_tokens",
      "UInt32 DEFAULT 0",
    );
    this.log("llm_spans token-detail columns ready");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    for (const col of [
      "prompt_cached_tokens",
      "prompt_audio_tokens",
      "completion_reasoning_tokens",
      "completion_audio_tokens",
    ]) {
      await client.command({
        query: `ALTER TABLE ${database}.llm_spans DROP COLUMN IF EXISTS ${col}`,
      });
    }
    this.log("llm_spans token-detail columns dropped");
  }
}
