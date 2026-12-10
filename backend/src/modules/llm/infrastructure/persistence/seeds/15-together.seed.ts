/**
 * LLM Seed: Together AI — OpenAI-compatible inference.
 *
 * Verified against https://docs.together.ai/docs/serverless-models (re-checked
 * 2026-09-27, WebFetch — NOT memory). `meta-llama/Llama-3.3-70B-Instruct-Turbo`,
 * `deepseek-ai/DeepSeek-V4-Pro-0813` and `Qwen/Qwen3.7-Max` all remain offered.
 * `deepseek-ai/DeepSeek-V3` and `Qwen/Qwen2.5-72B-Instruct-Turbo` are still
 * absent → stay ARCHIVED below. Newest serverless flagships now offered —
 * `Qwen/Qwen3.8-2.4T-A95B`, `moonshotai/Kimi-K3`, `zai-org/GLM-5.3` and
 * `deepseek-ai/DeepSeek-V4.1-Flash` — are ADDED.
 */

import { DataSource } from "typeorm";
import { BaseSeed } from "../../../../../database/shared/BaseSeed";
import {
  type LLMProviderData,
  resolveAllLLMContexts,
  cleanupProviderType,
  insertProviders,
} from "./_shared/llm-seed-helpers";

const PROVIDER_TYPE = "together";

const providers: LLMProviderData[] = [
  {
    name: "Together Llama 3.3 70B Turbo",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "together-CONFIGURE_ME",
    base_url: "https://api.together.xyz/v1",
    model_id: "meta-llama/Llama-3.3-70B-Instruct-Turbo",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Together DeepSeek V4 Pro",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "together-CONFIGURE_ME",
    base_url: "https://api.together.xyz/v1",
    model_id: "deepseek-ai/DeepSeek-V4-Pro-0813",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Together Qwen3.7 Max",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "together-CONFIGURE_ME",
    base_url: "https://api.together.xyz/v1",
    model_id: "Qwen/Qwen3.7-Max",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Together Qwen3.8 2.4T A95B",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "together-CONFIGURE_ME",
    base_url: "https://api.together.xyz/v1",
    model_id: "Qwen/Qwen3.8-2.4T-A95B",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Together Kimi K3",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "together-CONFIGURE_ME",
    base_url: "https://api.together.xyz/v1",
    model_id: "moonshotai/Kimi-K3",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Together GLM-5.3",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "together-CONFIGURE_ME",
    base_url: "https://api.together.xyz/v1",
    model_id: "zai-org/GLM-5.3",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Together DeepSeek V4.1 Flash",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "together-CONFIGURE_ME",
    base_url: "https://api.together.xyz/v1",
    model_id: "deepseek-ai/DeepSeek-V4.1-Flash",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },

  // ─────────────────────────────────────────────────────────────────────────
  // ARCHIVED — NOT seeded. Positively absent from Together's serverless model
  // list as of 2026-09-27 (docs.together.ai/docs/serverless-models). Kept here
  // (commented, never deleted) as history. Re-verify before uncommenting.
  //
  //   deepseek-ai/DeepSeek-V3              — superseded by DeepSeek-V4* serverless
  //   Qwen/Qwen2.5-72B-Instruct-Turbo     — superseded by Qwen3.x serverless
];

export class TogetherLLMSeed extends BaseSeed {
  name = "TogetherLLMSeed";
  moduleName = "llm";
  order = 15;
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
    this.logSuccess(`Together AI: ${totalInserted} models seeded across ${contexts.length} organizations`);
  }
}
