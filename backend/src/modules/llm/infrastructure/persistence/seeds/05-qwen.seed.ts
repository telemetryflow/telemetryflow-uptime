/**
 * LLM Seed: Alibaba Qwen — REAL, currently-served models only.
 *
 * Re-verified 2026-09-27 against the ONLINE Alibaba Cloud Model Studio catalog
 * (https://www.alibabacloud.com/help/en/model-studio/models) + DashScope docs,
 * NOT from memory. The Text-Generation section confirms the current flagship
 * line `qwen3.8-max`, `qwen3.8-flash`, `qwen3.7-plus`; the `qwen3-max` /
 * `qwen3-max-preview` and `qwen3.7-max` ids remain served per the Model Studio
 * / Qwen-Code lineup.
 *
 * UNCERTAINTY RULE: Alibaba's docs are sparse on the older `qwen3.5-*` / `-a3b`
 * open snapshots and the `-preview` Max tiers. None could be POSITIVELY
 * confirmed retired, so they are left exactly as-is (already inactive where
 * applicable) rather than archived.
 */

import { DataSource } from "typeorm";
import { BaseSeed } from "../../../../../database/shared/BaseSeed";
import {
  type LLMProviderData,
  resolveAllLLMContexts,
  cleanupProviderType,
  insertProviders,
} from "./_shared/llm-seed-helpers";

const PROVIDER_TYPE = "qwen";

const providers: LLMProviderData[] = [
  {
    name: "Alibaba Qwen3.8 Max",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-CONFIGURE_ME",
    base_url: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    model_id: "qwen3.8-max",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Alibaba Qwen3.8 Flash",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-CONFIGURE_ME",
    base_url: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    model_id: "qwen3.8-flash",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Alibaba Qwen3.7 Max",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-CONFIGURE_ME",
    base_url: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    model_id: "qwen3.7-max",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Alibaba Qwen3.7 Max Preview",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-CONFIGURE_ME",
    base_url: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    model_id: "qwen3.7-max-preview",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Alibaba Qwen3.6 Max Preview",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-CONFIGURE_ME",
    base_url: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    model_id: "qwen3.6-max-preview",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Alibaba Qwen3 Max",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-CONFIGURE_ME",
    base_url: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    model_id: "qwen3-max",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Alibaba Qwen3.6 Plus",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-CONFIGURE_ME",
    base_url: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    model_id: "qwen3.6-plus",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Alibaba Qwen3.6 Flash",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-CONFIGURE_ME",
    base_url: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    model_id: "qwen3.6-flash",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Alibaba Qwen3.6 35B A3B",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-CONFIGURE_ME",
    base_url: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    model_id: "qwen3.6-35b-a3b",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Alibaba Qwen3.6 27B",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-CONFIGURE_ME",
    base_url: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    model_id: "qwen3.6-27b",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Alibaba Qwen3.5 Plus",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-CONFIGURE_ME",
    base_url: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    model_id: "qwen3.5-plus",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Alibaba Qwen3.5 9B",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-CONFIGURE_ME",
    base_url: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    model_id: "qwen3.5-9b",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Alibaba Qwen3.5 35B A3B",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-CONFIGURE_ME",
    base_url: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    model_id: "qwen3.5-35b-a3b",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Alibaba Qwen3.5 27B",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-CONFIGURE_ME",
    base_url: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    model_id: "qwen3.5-27b",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Alibaba Qwen3.5 122B A10B",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-CONFIGURE_ME",
    base_url: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    model_id: "qwen3.5-122b-a10b",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Alibaba Qwen3.7 Plus",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-CONFIGURE_ME",
    base_url: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    model_id: "qwen3.7-plus",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Alibaba Qwen3.7 Flash",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-CONFIGURE_ME",
    base_url: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    model_id: "qwen3.7-flash",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Alibaba Qwen3.6 122B A10B",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-CONFIGURE_ME",
    base_url: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    model_id: "qwen3.6-122b-a10b",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },

  // ─────────────────────────────────────────────────────────────────────────
  // ARCHIVED — NONE. As of the 2026-09-27 re-verification, no seeded Qwen model_id
  // could be POSITIVELY confirmed retired or renamed on the Alibaba Cloud Model
  // Studio catalog (docs are sparse on the `qwen3.5-*` open snapshots and the
  // `-preview` Max tiers). Per the uncertainty rule, all are left as-is rather
  // than archived. Re-verify at
  // https://www.alibabacloud.com/help/en/model-studio/models before removing any.
];

export class QwenLLMSeed extends BaseSeed {
  name = "QwenLLMSeed";
  moduleName = "llm";
  order = 5;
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
    this.logSuccess(`Alibaba Qwen: ${totalInserted} models seeded across ${contexts.length} organizations`);
  }
}
