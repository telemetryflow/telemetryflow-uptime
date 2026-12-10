/**
 * LLM Seed: OpenAI ChatGPT — REAL, currently-served models only.
 *
 * Verified against the ONLINE catalog at
 * https://developers.openai.com/api/docs/models (OpenAI) cross-checked with the
 * authoritative Azure Foundry model table (same underlying OpenAI families) at
 * https://learn.microsoft.com/en-us/azure/foundry/foundry-models/concepts/models-sold-directly-by-azure
 * (both re-verified 2026-09-27), NOT from memory.
 *
 * Re-verification 2026-09-27: GPT-6 Sol + GPT-6 Luna joined the GPT-6 family on
 * 2026-09-22 (2nd/3rd tiers, successors to GPT-5.6 Sol/Luna) and were ADDED. No
 * GPT-6 Terra yet; GPT-5.6 Terra stays active with no successor. GPT-5.6/5.5/5.4/
 * 5/4.1/o-series remain served (o3 & gpt-4.5 were retired from ChatGPT only, not
 * positively confirmed removed from the API → kept per the uncertainty rule).
 *
 * The current flagship line is GPT-6 (Astra), with the GPT-5.6 Sol/Terra/Luna
 * tier below it. The GPT-5.6 family is named Sol/Terra/Luna — there is NO `-pro`
 * or `-mini` snapshot at the 5.6 tier — and GPT-5.5 ships as a single `gpt-5.5`
 * model with no `-pro` variant. Ids that OpenAI/Azure do NOT serve today
 * (gpt-5.6-pro, gpt-5.6-mini, gpt-5.5-pro) plus the retired gpt-5.3-chat are kept
 * ARCHIVED (commented, never deleted) at the bottom — re-verify at the docs URL
 * before uncommenting any of them.
 */

import { DataSource } from "typeorm";
import { BaseSeed } from "../../../../../database/shared/BaseSeed";
import {
  type LLMProviderData,
  resolveAllLLMContexts,
  cleanupProviderType,
  insertProviders,
} from "./_shared/llm-seed-helpers";

const PROVIDER_TYPE = "openai";

const providers: LLMProviderData[] = [
  // ── GPT-6 (current flagship — confirmed served) ───────────────────────────
  {
    name: "OpenAI GPT-6 Astra",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-CONFIGURE_ME",
    base_url: "https://api.openai.com/v1",
    model_id: "gpt-6-astra",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.8 }),
    is_default: false,
    is_active: true,
  },
  {
    // Added 2026-09-27: GPT-6 Sol/Luna joined the GPT-6 family 2026-09-22 as
    // the 2nd/3rd tiers (successors to GPT-5.6 Sol/Luna). No GPT-6 Terra yet.
    name: "OpenAI GPT-6 Sol",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-CONFIGURE_ME",
    base_url: "https://api.openai.com/v1",
    model_id: "gpt-6-sol",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.8 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "OpenAI GPT-6 Luna",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-CONFIGURE_ME",
    base_url: "https://api.openai.com/v1",
    model_id: "gpt-6-luna",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.8 }),
    is_default: false,
    is_active: true,
  },

  // ── GPT-5.6 Sol / Terra / Luna (confirmed served) ─────────────────────────
  {
    name: "OpenAI GPT-5.6 Sol",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-CONFIGURE_ME",
    base_url: "https://api.openai.com/v1",
    model_id: "gpt-5.6-sol",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.8 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "OpenAI GPT-5.6 Terra",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-CONFIGURE_ME",
    base_url: "https://api.openai.com/v1",
    model_id: "gpt-5.6-terra",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.8 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "OpenAI GPT-5.6 Luna",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-CONFIGURE_ME",
    base_url: "https://api.openai.com/v1",
    model_id: "gpt-5.6-luna",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.8 }),
    is_default: false,
    is_active: true,
  },
  {
    // `gpt-5.6` is a served alias that routes to GPT-5.6 Sol (OpenAI docs).
    name: "OpenAI GPT-5.6",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-CONFIGURE_ME",
    base_url: "https://api.openai.com/v1",
    model_id: "gpt-5.6",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.8 }),
    is_default: false,
    is_active: true,
  },

  // ── GPT-5.5 (confirmed served — single model, no -pro variant) ────────────
  {
    name: "OpenAI GPT-5.5",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-CONFIGURE_ME",
    base_url: "https://api.openai.com/v1",
    model_id: "gpt-5.5",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.8 }),
    is_default: false,
    is_active: true,
  },

  // ── GPT-5.4 family (confirmed served) ─────────────────────────────────────
  {
    name: "OpenAI GPT-5.4 Pro",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-CONFIGURE_ME",
    base_url: "https://api.openai.com/v1",
    model_id: "gpt-5.4-pro",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.8 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "OpenAI GPT-5.4",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-CONFIGURE_ME",
    base_url: "https://api.openai.com/v1",
    model_id: "gpt-5.4",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.8 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "OpenAI GPT-5.4 Mini",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-CONFIGURE_ME",
    base_url: "https://api.openai.com/v1",
    model_id: "gpt-5.4-mini",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.8 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "OpenAI GPT-5.4 Nano",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-CONFIGURE_ME",
    base_url: "https://api.openai.com/v1",
    model_id: "gpt-5.4-nano",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.8 }),
    is_default: false,
    is_active: true,
  },

  // ── GPT-5 / GPT-4.1 / o-series (confirmed served) ─────────────────────────
  {
    name: "OpenAI GPT-5",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-CONFIGURE_ME",
    base_url: "https://api.openai.com/v1",
    model_id: "gpt-5",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.8 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "OpenAI GPT-4.1",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-CONFIGURE_ME",
    base_url: "https://api.openai.com/v1",
    model_id: "gpt-4.1",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.8 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "OpenAI GPT-4.1 Mini",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-CONFIGURE_ME",
    base_url: "https://api.openai.com/v1",
    model_id: "gpt-4.1-mini",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.8 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "OpenAI o3",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-CONFIGURE_ME",
    base_url: "https://api.openai.com/v1",
    model_id: "o3",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.8 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "OpenAI o4 Mini",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-CONFIGURE_ME",
    base_url: "https://api.openai.com/v1",
    model_id: "o4-mini",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.8 }),
    is_default: false,
    is_active: true,
  },

  // ─────────────────────────────────────────────────────────────────────────
  // ARCHIVED — NOT seeded. These ids are NOT served by the OpenAI API / Azure
  // Foundry catalog as of 2026-09-23 (verified against the official model docs).
  // Kept here (commented, not deleted) as history. Verify at
  // https://developers.openai.com/api/docs/models before uncommenting.
  //
  //   gpt-5.6-pro   — no `-pro` snapshot at the 5.6 tier (family = Sol/Terra/Luna)
  //   gpt-5.6-mini  — no `-mini` snapshot at the 5.6 tier (Terra is the mid tier)
  //   gpt-5.5-pro   — 5.5 ships as a single `gpt-5.5` model, no `-pro` variant
  //   gpt-5.3-chat  — retired June 29, 2026 (Azure Foundry model-retirement list)
];

export class OpenAILLMSeed extends BaseSeed {
  name = "OpenAILLMSeed";
  moduleName = "llm";
  order = 3;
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
    this.logSuccess(`OpenAI ChatGPT: ${totalInserted} models seeded across ${contexts.length} organizations`);
  }
}
