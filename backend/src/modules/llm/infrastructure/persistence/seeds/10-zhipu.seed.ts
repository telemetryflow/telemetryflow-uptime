/**
 * LLM Seed: Zhipu AI (Z.ai) GLM — REAL, currently-served models only.
 *
 * Re-verified 2026-09-27 against the ONLINE Zhipu model overview
 * (docs.bigmodel.cn/cn/guide/start/model-overview, redirected from
 * open.bigmodel.cn/dev/howuse/model), NOT from memory. The catalog's served
 * text/chat tier is: glm-5.3, glm-5.3-flash, glm-5.3-flashx, glm-5.2, glm-5.1,
 * glm-5, glm-5-turbo, glm-4.7, glm-4.7-flashx, glm-4.7-flash, glm-4.6,
 * glm-4.5-air (+ legacy glm-4.5-airx / glm-4-long / glm-4-flash-250414).
 *
 * 2026-09-27 changes:
 *   - ADDED glm-5.3-flashx (active) — flagship-tier, on the served catalog,
 *     was missing from the seed (also OpenRouter z-ai/glm-5.3-flashx).
 *   - ARCHIVED glm-5.3-air and glm-5.2-air — were is_active but are ABSENT from
 *     the served GLM-5 catalog, which enumerates flash/flashx (not -air) at the
 *     5.2/5.3 tiers; "-air" appears only at the 4.5 tier (glm-4.5-air/-airx).
 *
 * UNCERTAINTY RULE: the bare legacy glm-4.6/glm-4.5/glm-4/glm-4-flash ids and
 * the inactive glm-5.1-air/glm-5.2-flash sub-variants could not be POSITIVELY
 * confirmed retired, so they are left exactly as-is (already inactive).
 * API: https://open.bigmodel.cn — OpenAI-compatible at /api/paas/v4
 */

import { DataSource } from "typeorm";
import { BaseSeed } from "../../../../../database/shared/BaseSeed";
import {
  type LLMProviderData,
  resolveAllLLMContexts,
  cleanupProviderType,
  insertProviders,
} from "./_shared/llm-seed-helpers";

const PROVIDER_TYPE = "zhipu";

const providers: LLMProviderData[] = [
  {
    name: "Zhipu GLM-5.3",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "zhipu-CONFIGURE_ME",
    base_url: "https://open.bigmodel.cn/api/paas/v4",
    model_id: "glm-5.3",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Zhipu GLM-5.3 FlashX",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "zhipu-CONFIGURE_ME",
    base_url: "https://open.bigmodel.cn/api/paas/v4",
    model_id: "glm-5.3-flashx",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Zhipu GLM-5.3 Flash",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "zhipu-CONFIGURE_ME",
    base_url: "https://open.bigmodel.cn/api/paas/v4",
    model_id: "glm-5.3-flash",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Zhipu GLM-5.2",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "zhipu-CONFIGURE_ME",
    base_url: "https://open.bigmodel.cn/api/paas/v4",
    model_id: "glm-5.2",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Zhipu GLM-5.1",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "zhipu-CONFIGURE_ME",
    base_url: "https://open.bigmodel.cn/api/paas/v4",
    model_id: "glm-5.1",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Zhipu GLM-5 Turbo",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "zhipu-CONFIGURE_ME",
    base_url: "https://open.bigmodel.cn/api/paas/v4",
    model_id: "glm-5-turbo",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Zhipu GLM-5",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "zhipu-CONFIGURE_ME",
    base_url: "https://open.bigmodel.cn/api/paas/v4",
    model_id: "glm-5",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Zhipu GLM-4.7 FlashX",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "zhipu-CONFIGURE_ME",
    base_url: "https://open.bigmodel.cn/api/paas/v4",
    model_id: "glm-4.7-flashx",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Zhipu GLM-4.7 Flash",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "zhipu-CONFIGURE_ME",
    base_url: "https://open.bigmodel.cn/api/paas/v4",
    model_id: "glm-4.7-flash",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Zhipu GLM-4.7",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "zhipu-CONFIGURE_ME",
    base_url: "https://open.bigmodel.cn/api/paas/v4",
    model_id: "glm-4.7",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Zhipu GLM-4.6",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "zhipu-CONFIGURE_ME",
    base_url: "https://open.bigmodel.cn/api/paas/v4",
    model_id: "glm-4.6",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Zhipu GLM-4.5",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "zhipu-CONFIGURE_ME",
    base_url: "https://open.bigmodel.cn/api/paas/v4",
    model_id: "glm-4.5",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Zhipu GLM-4.5 Air",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "zhipu-CONFIGURE_ME",
    base_url: "https://open.bigmodel.cn/api/paas/v4",
    model_id: "glm-4.5-air",
    model_config: JSON.stringify({ maxTokens: 4096, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Zhipu GLM-4 Flash",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "zhipu-CONFIGURE_ME",
    base_url: "https://open.bigmodel.cn/api/paas/v4",
    model_id: "glm-4-flash",
    model_config: JSON.stringify({ maxTokens: 4096, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Zhipu GLM-4",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "zhipu-CONFIGURE_ME",
    base_url: "https://open.bigmodel.cn/api/paas/v4",
    model_id: "glm-4",
    model_config: JSON.stringify({ maxTokens: 4096, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Zhipu GLM-5.2 Flash",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "zhipu-CONFIGURE_ME",
    base_url: "https://open.bigmodel.cn/api/paas/v4",
    model_id: "glm-5.2-flash",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Zhipu GLM-5.1 Air",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "zhipu-CONFIGURE_ME",
    base_url: "https://open.bigmodel.cn/api/paas/v4",
    model_id: "glm-5.1-air",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },

  // ─────────────────────────────────────────────────────────────────────────
  // ARCHIVED — NOT seeded. Kept here (commented, not deleted) as history.
  // Re-verify at https://docs.bigmodel.cn/cn/guide/start/model-overview BEFORE
  // uncommenting.
  //
  //   glm-5.3-air  — ABSENT from the served GLM-5.3 tier (catalog serves
  //                  glm-5.3 / -flash / -flashx; no -air). Was is_active.
  //   glm-5.2-air  — ABSENT from the served GLM-5.2 tier (no -air variant).
  //                  Was is_active. "-air" appears only at the 4.5 tier.
  //
  // The bare legacy glm-4.6/glm-4.5/glm-4/glm-4-flash and the inactive
  // glm-5.1-air/glm-5.2-flash sub-variants remain (already inactive) per the
  // uncertainty rule — not positively confirmed retired.
];

export class ZhipuLLMSeed extends BaseSeed {
  name = "ZhipuLLMSeed";
  moduleName = "llm";
  order = 10;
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
    this.logSuccess(`Zhipu GLM: ${totalInserted} models seeded across ${contexts.length} organizations`);
  }
}
