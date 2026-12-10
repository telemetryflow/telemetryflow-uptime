/**
 * LLM Seed: OpenRouter — OpenAI-compatible aggregator
 *
 * Full current-generation catalog in OpenRouter `vendor/model` format.
 * OpenRouter deletes + re-inserts this provider type on every seed run
 * (cleanupProviderType), so the list below is authoritative.
 *
 * Re-verified 2026-09-27 against https://openrouter.ai/models (+ per-vendor
 * pages openrouter.ai/anthropic, /openai; WebFetch — NOT memory). OpenRouter
 * retains older model slugs long after launch; the previously-seeded slugs
 * could NOT be positively confirmed removed (their model pages still resolve),
 * so per the uncertainty rule they are left active — nothing archived.
 * 2026-09-27: ADDED the newest confirmed flagships from the vendor pages —
 * anthropic/claude-sonnet-5, openai/gpt-6-astra-pro and openai/gpt-6-astra —
 * active, newest first. (Prior flagships Claude Opus 5.5, GPT-6 Sol, Grok 4.7,
 * GLM-5.3 FlashX remain.)
 */

import { DataSource } from "typeorm";
import { BaseSeed } from "../../../../../database/shared/BaseSeed";
import {
  type LLMProviderData,
  resolveAllLLMContexts,
  cleanupProviderType,
  insertProviders,
} from "./_shared/llm-seed-helpers";

const PROVIDER_TYPE = "openrouter";
const BASE_URL = "https://openrouter.ai/api/v1";

function m(name: string, modelId: string, maxTokens: number, isDefault = false): LLMProviderData {
  return {
    name: `OpenRouter ${name}`,
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-or-CONFIGURE_ME",
    base_url: BASE_URL,
    model_id: modelId,
    model_config: JSON.stringify({ maxTokens, temperature: 0.7 }),
    is_default: isDefault,
    is_active: true,
  };
}

const providers: LLMProviderData[] = [
  // ── Current flagships (2026-09, added from live openrouter.ai/models) ─────
  m("Claude Sonnet 5", "anthropic/claude-sonnet-5", 65536),
  m("GPT-6 Astra Pro", "openai/gpt-6-astra-pro", 65536),
  m("GPT-6 Astra", "openai/gpt-6-astra", 65536),
  m("Claude Opus 5.5", "anthropic/claude-opus-5.5", 65536),
  m("GPT-6 Sol Pro", "openai/gpt-6-sol-pro", 65536),
  m("GPT-6 Sol", "openai/gpt-6-sol", 65536),
  m("Grok 4.7", "x-ai/grok-4.7", 65536),
  m("GLM-5.3 FlashX", "z-ai/glm-5.3-flashx", 65536),
  // ── Prior generation (still resolving on OpenRouter — kept active) ────────
  m("Claude Fable 1", "anthropic/claude-fable-1", 65536),
  m("Claude Opus 4.8", "anthropic/claude-opus-4-8", 65536),
  m("Claude Sonnet 4.7", "anthropic/claude-sonnet-4-7", 65536),
  m("GPT-5.6 Pro", "openai/gpt-5.6-pro", 65536),
  m("GPT-5.5 Pro", "openai/gpt-5.5-pro", 65536),
  m("Gemini 3.6 Pro", "google/gemini-3.6-pro-preview", 65536),
  m("Gemini 3.6 Flash", "google/gemini-3.6-flash", 65536),
  m("DeepSeek V4.1 Pro", "deepseek/deepseek-v4.1-pro", 65536),
  m("DeepSeek V4 Flash", "deepseek/deepseek-v4-flash", 65536),
  m("Qwen3.7 Max", "qwen/qwen3.7-max-preview", 65536),
  m("GLM-5.3", "zhipu/glm-5.3", 65536),
  m("Grok 4.20", "x-ai/grok-4.20-0309", 65536),
  m("Kimi K2.6", "moonshotai/kimi-k2.6", 65536),
  m("Llama 4 Maverick", "meta-llama/llama-4-maverick", 65536),
  m("Mistral Medium 3.1", "mistralai/mistral-medium-2508", 65536),
  // ── Archived (legacy generations — kept as reference) ───────────────────
  // m("GPT-4o", "openai/gpt-4o", 16384),
  // m("Claude Sonnet 4", "anthropic/claude-sonnet-4", 8192),
  // m("Gemini 2.5 Pro", "google/gemini-2.5-pro", 8192),
];

export class OpenRouterLLMSeed extends BaseSeed {
  name = "OpenRouterLLMSeed";
  moduleName = "llm";
  order = 13;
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
    this.logSuccess(`OpenRouter: ${totalInserted} models seeded across ${contexts.length} organizations`);
  }
}
