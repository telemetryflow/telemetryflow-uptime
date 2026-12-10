/**
 * LLM Seed: NVIDIA NIM — OpenAI-compatible integrate API.
 *
 * Verified against https://build.nvidia.com/models (re-checked 2026-09-27,
 * WebFetch — NOT memory). Current NIM catalog leads with the Nemotron-3
 * (Ultra/Super) and DeepSeek-V4.1 families. `nvidia/nemotron-3-super-120b-a12b`
 * and `deepseek-ai/deepseek-v4.1-flash` remain listed. The three legacy ids
 * (`meta/llama-3.3-70b-instruct`, `nvidia/llama-3.3-nemotron-super-49b-v1`,
 * `deepseek-ai/deepseek-r1`) were again NOT on the visible catalog page but the
 * catalog is paginated (page 2 exists) so removal could NOT be positively
 * confirmed — per the uncertainty rule they are LEFT unchanged. New flagship
 * `nvidia/nemotron-3-ultra-550b-a55b` is ADDED.
 */

import { DataSource } from "typeorm";
import { BaseSeed } from "../../../../../database/shared/BaseSeed";
import {
  type LLMProviderData,
  resolveAllLLMContexts,
  cleanupProviderType,
  insertProviders,
} from "./_shared/llm-seed-helpers";

const PROVIDER_TYPE = "nvidia";

const providers: LLMProviderData[] = [
  {
    name: "NVIDIA Nemotron 3 Ultra 550B",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "nvapi-CONFIGURE_ME",
    base_url: "https://integrate.api.nvidia.com/v1",
    model_id: "nvidia/nemotron-3-ultra-550b-a55b",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "NVIDIA Nemotron 3 Super 120B",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "nvapi-CONFIGURE_ME",
    base_url: "https://integrate.api.nvidia.com/v1",
    model_id: "nvidia/nemotron-3-super-120b-a12b",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "NVIDIA DeepSeek V4.1 Flash",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "nvapi-CONFIGURE_ME",
    base_url: "https://integrate.api.nvidia.com/v1",
    model_id: "deepseek-ai/deepseek-v4.1-flash",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "NVIDIA Llama 3.3 70B Instruct",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "nvapi-CONFIGURE_ME",
    base_url: "https://integrate.api.nvidia.com/v1",
    model_id: "meta/llama-3.3-70b-instruct",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "NVIDIA Nemotron Super 49B",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "nvapi-CONFIGURE_ME",
    base_url: "https://integrate.api.nvidia.com/v1",
    model_id: "nvidia/llama-3.3-nemotron-super-49b-v1",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "NVIDIA DeepSeek R1",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "nvapi-CONFIGURE_ME",
    base_url: "https://integrate.api.nvidia.com/v1",
    model_id: "deepseek-ai/deepseek-r1",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
];

export class NvidiaLLMSeed extends BaseSeed {
  name = "NvidiaLLMSeed";
  moduleName = "llm";
  order = 18;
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
    this.logSuccess(`NVIDIA NIM: ${totalInserted} models seeded across ${contexts.length} organizations`);
  }
}
