/**
 * LLM Seed: DeepInfra — OpenAI-compatible inference.
 *
 * Verified against https://deepinfra.com/models (re-checked 2026-09-27, WebFetch
 * — NOT memory). `moonshotai/Kimi-K3`, `zai-org/GLM-5.3` and
 * `deepseek-ai/DeepSeek-V4.1-Flash` remain on the featured catalog. The three
 * legacy ids (`meta-llama/Llama-3.3-70B-Instruct`, `deepseek-ai/DeepSeek-V3`,
 * `Qwen/Qwen2.5-72B-Instruct`) are again NOT on the featured list, but DeepInfra
 * hosts a large long-tail catalog and their removal could NOT be positively
 * confirmed, so per the uncertainty rule they are LEFT unchanged. Newest
 * featured `Qwen/Qwen3.8-2.4T-A95B`, `deepseek-ai/DeepSeek-V3.2` and
 * `XiaomiMiMo/MiMo-V2.6-Pro` are ADDED.
 */

import { DataSource } from "typeorm";
import { BaseSeed } from "../../../../../database/shared/BaseSeed";
import {
  type LLMProviderData,
  resolveAllLLMContexts,
  cleanupProviderType,
  insertProviders,
} from "./_shared/llm-seed-helpers";

const PROVIDER_TYPE = "deepinfra";

const providers: LLMProviderData[] = [
  {
    name: "DeepInfra Kimi K3",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "di-CONFIGURE_ME",
    base_url: "https://api.deepinfra.com/v1/openai",
    model_id: "moonshotai/Kimi-K3",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "DeepInfra GLM-5.3",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "di-CONFIGURE_ME",
    base_url: "https://api.deepinfra.com/v1/openai",
    model_id: "zai-org/GLM-5.3",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "DeepInfra DeepSeek V4.1 Flash",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "di-CONFIGURE_ME",
    base_url: "https://api.deepinfra.com/v1/openai",
    model_id: "deepseek-ai/DeepSeek-V4.1-Flash",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "DeepInfra Qwen3.8 2.4T A95B",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "di-CONFIGURE_ME",
    base_url: "https://api.deepinfra.com/v1/openai",
    model_id: "Qwen/Qwen3.8-2.4T-A95B",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "DeepInfra DeepSeek V3.2",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "di-CONFIGURE_ME",
    base_url: "https://api.deepinfra.com/v1/openai",
    model_id: "deepseek-ai/DeepSeek-V3.2",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "DeepInfra MiMo V2.6 Pro",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "di-CONFIGURE_ME",
    base_url: "https://api.deepinfra.com/v1/openai",
    model_id: "XiaomiMiMo/MiMo-V2.6-Pro",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "DeepInfra Llama 3.3 70B Instruct",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "di-CONFIGURE_ME",
    base_url: "https://api.deepinfra.com/v1/openai",
    model_id: "meta-llama/Llama-3.3-70B-Instruct",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "DeepInfra DeepSeek V3",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "di-CONFIGURE_ME",
    base_url: "https://api.deepinfra.com/v1/openai",
    model_id: "deepseek-ai/DeepSeek-V3",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "DeepInfra Qwen2.5 72B Instruct",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "di-CONFIGURE_ME",
    base_url: "https://api.deepinfra.com/v1/openai",
    model_id: "Qwen/Qwen2.5-72B-Instruct",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
];

export class DeepInfraLLMSeed extends BaseSeed {
  name = "DeepInfraLLMSeed";
  moduleName = "llm";
  order = 20;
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
    this.logSuccess(`DeepInfra: ${totalInserted} models seeded across ${contexts.length} organizations`);
  }
}
