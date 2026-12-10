/**
 * LLM Seed: Fireworks AI — OpenAI-compatible inference.
 *
 * Verified against https://fireworks.ai/models (re-checked 2026-09-27, WebFetch
 * — NOT memory). `accounts/fireworks/models/llama-v3p3-70b-instruct`,
 * `.../qwen2p5-72b-instruct`, `.../deepseek-v4-pro-0813` and `.../kimi-k3` all
 * remain offered (Fireworks lists both `deepseek-v4-pro` and dated
 * `deepseek-v4-pro-0813` snapshots — kept as-is). `.../deepseek-v3` is still
 * absent → stays ARCHIVED below. Newly-listed `.../deepseek-v4-flash` and
 * `.../qwen3-235b-a22b` are ADDED.
 */

import { DataSource } from "typeorm";
import { BaseSeed } from "../../../../../database/shared/BaseSeed";
import {
  type LLMProviderData,
  resolveAllLLMContexts,
  cleanupProviderType,
  insertProviders,
} from "./_shared/llm-seed-helpers";

const PROVIDER_TYPE = "fireworks";

const providers: LLMProviderData[] = [
  {
    name: "Fireworks Llama 3.3 70B Instruct",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "fw-CONFIGURE_ME",
    base_url: "https://api.fireworks.ai/inference/v1",
    model_id: "accounts/fireworks/models/llama-v3p3-70b-instruct",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Fireworks DeepSeek V4 Pro",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "fw-CONFIGURE_ME",
    base_url: "https://api.fireworks.ai/inference/v1",
    model_id: "accounts/fireworks/models/deepseek-v4-pro-0813",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Fireworks Kimi K3",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "fw-CONFIGURE_ME",
    base_url: "https://api.fireworks.ai/inference/v1",
    model_id: "accounts/fireworks/models/kimi-k3",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Fireworks Qwen2.5 72B Instruct",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "fw-CONFIGURE_ME",
    base_url: "https://api.fireworks.ai/inference/v1",
    model_id: "accounts/fireworks/models/qwen2p5-72b-instruct",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Fireworks DeepSeek V4 Flash",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "fw-CONFIGURE_ME",
    base_url: "https://api.fireworks.ai/inference/v1",
    model_id: "accounts/fireworks/models/deepseek-v4-flash",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Fireworks Qwen3 235B A22B",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "fw-CONFIGURE_ME",
    base_url: "https://api.fireworks.ai/inference/v1",
    model_id: "accounts/fireworks/models/qwen3-235b-a22b",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },

  // ─────────────────────────────────────────────────────────────────────────
  // ARCHIVED — NOT seeded. Positively absent from Fireworks' model list as of
  // 2026-09-27 (fireworks.ai/models). Kept here (commented, never deleted) as
  // history. Re-verify before uncommenting.
  //
  //   accounts/fireworks/models/deepseek-v3 — superseded by deepseek-v4* / v4.1
];

export class FireworksLLMSeed extends BaseSeed {
  name = "FireworksLLMSeed";
  moduleName = "llm";
  order = 16;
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
    this.logSuccess(`Fireworks AI: ${totalInserted} models seeded across ${contexts.length} organizations`);
  }
}
