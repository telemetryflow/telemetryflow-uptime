/**
 * LLM Seed: Groq — OpenAI-compatible LPU inference.
 *
 * Verified against https://console.groq.com/docs/models (re-checked 2026-09-27,
 * WebFetch — NOT memory). `llama-3.3-70b-versatile`, `llama-3.1-8b-instant`,
 * `openai/gpt-oss-120b` (production) and `qwen/qwen3.8-27b` (preview) all remain
 * in Groq's current list. `moonshotai/kimi-k2-instruct` is still absent from
 * both production and preview → stays ARCHIVED below. Newly-offered chat models
 * `openai/gpt-oss-20b` (production) and `minimaxai/minimax-m2.7` (preview) are
 * ADDED.
 */

import { DataSource } from "typeorm";
import { BaseSeed } from "../../../../../database/shared/BaseSeed";
import {
  type LLMProviderData,
  resolveAllLLMContexts,
  cleanupProviderType,
  insertProviders,
} from "./_shared/llm-seed-helpers";

const PROVIDER_TYPE = "groq";

const providers: LLMProviderData[] = [
  {
    name: "Groq Llama 3.3 70B Versatile",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "gsk_CONFIGURE_ME",
    base_url: "https://api.groq.com/openai/v1",
    model_id: "llama-3.3-70b-versatile",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Groq Llama 3.1 8B Instant",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "gsk_CONFIGURE_ME",
    base_url: "https://api.groq.com/openai/v1",
    model_id: "llama-3.1-8b-instant",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Groq GPT-OSS 120B",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "gsk_CONFIGURE_ME",
    base_url: "https://api.groq.com/openai/v1",
    model_id: "openai/gpt-oss-120b",
    model_config: JSON.stringify({ maxTokens: 32768, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Groq Qwen3.8 27B",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "gsk_CONFIGURE_ME",
    base_url: "https://api.groq.com/openai/v1",
    model_id: "qwen/qwen3.8-27b",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Groq GPT-OSS 20B",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "gsk_CONFIGURE_ME",
    base_url: "https://api.groq.com/openai/v1",
    model_id: "openai/gpt-oss-20b",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Groq MiniMax M2.7",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "gsk_CONFIGURE_ME",
    base_url: "https://api.groq.com/openai/v1",
    model_id: "minimaxai/minimax-m2.7",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },

  // ─────────────────────────────────────────────────────────────────────────
  // ARCHIVED — NOT seeded. Positively removed from Groq's model list as of
  // 2026-09-27 (absent from console.groq.com/docs/models production + preview).
  // Kept here (commented, never deleted) as history. Re-verify at the docs URL
  // before uncommenting.
  //
  //   moonshotai/kimi-k2-instruct — decommissioned on Groq (no longer served)
];

export class GroqLLMSeed extends BaseSeed {
  name = "GroqLLMSeed";
  moduleName = "llm";
  order = 14;
  dependencies = ["DefaultUsersSeed", "OrganizationsSeed"];

  async run(dataSource: DataSource): Promise<void> {
    const contexts = await resolveAllLLMContexts(
      dataSource,
      this.findRecord.bind(this),
      this.logError.bind(this),
    );
    if (contexts.length === 0) return;

    let totalInserted = 0;
    for (const ctx of contexts) {
      await cleanupProviderType(dataSource, ctx.organizationId, PROVIDER_TYPE);
      totalInserted += await insertProviders(dataSource, ctx, providers);
    }
    this.logSuccess(`Groq: ${totalInserted} models seeded across ${contexts.length} organizations`);
  }
}
