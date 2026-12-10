/**
 * LLM Seed: Azure OpenAI — REAL, currently-served models only.
 *
 * OpenAI-compatible via a per-resource deployment endpoint. Verified against the
 * authoritative Azure Foundry model catalog (page dated 2026-09-04) at
 * https://learn.microsoft.com/en-us/azure/ai-foundry/foundry-models/concepts/models-sold-directly-by-azure
 * (re-checked 2026-09-27, page dated 2026-09-21), NOT from memory. Azure serves
 * the same underlying OpenAI model families as the first-party API.
 *
 * Every previously-seeded id (gpt-6-astra, gpt-5.6-sol/terra/luna, gpt-5.5,
 * gpt-5, o3, o4-mini, gpt-4.1, gpt-4o, gpt-4o-mini) is still sold directly by
 * Azure and stays ACTIVE — the catalog lists only live models "excluding
 * deprecated and retired models". The GPT-6 line now also serves `gpt-6-sol`
 * and `gpt-6-luna`, which are ADDED. Nothing previously seeded is retired, so
 * the ARCHIVED block at the bottom stays intentionally empty.
 */

import { DataSource } from "typeorm";
import { BaseSeed } from "../../../../../database/shared/BaseSeed";
import {
  type LLMProviderData,
  resolveAllLLMContexts,
  cleanupProviderType,
  insertProviders,
} from "./_shared/llm-seed-helpers";

const PROVIDER_TYPE = "azure-openai";

const providers: LLMProviderData[] = [
  // ── GPT-6 (current flagship — confirmed served on Azure Foundry) ──────────
  {
    name: "Azure OpenAI GPT-6 Astra",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "azure-CONFIGURE_ME",
    base_url: "https://YOUR-RESOURCE.openai.azure.com",
    model_id: "gpt-6-astra",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Azure OpenAI GPT-6 Sol",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "azure-CONFIGURE_ME",
    base_url: "https://YOUR-RESOURCE.openai.azure.com",
    model_id: "gpt-6-sol",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Azure OpenAI GPT-6 Luna",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "azure-CONFIGURE_ME",
    base_url: "https://YOUR-RESOURCE.openai.azure.com",
    model_id: "gpt-6-luna",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },

  // ── GPT-5.6 Sol / Terra / Luna (confirmed served) ─────────────────────────
  {
    name: "Azure OpenAI GPT-5.6 Sol",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "azure-CONFIGURE_ME",
    base_url: "https://YOUR-RESOURCE.openai.azure.com",
    model_id: "gpt-5.6-sol",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Azure OpenAI GPT-5.6 Terra",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "azure-CONFIGURE_ME",
    base_url: "https://YOUR-RESOURCE.openai.azure.com",
    model_id: "gpt-5.6-terra",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Azure OpenAI GPT-5.6 Luna",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "azure-CONFIGURE_ME",
    base_url: "https://YOUR-RESOURCE.openai.azure.com",
    model_id: "gpt-5.6-luna",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },

  // ── GPT-5.5 / GPT-5 (confirmed served) ────────────────────────────────────
  {
    name: "Azure OpenAI GPT-5.5",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "azure-CONFIGURE_ME",
    base_url: "https://YOUR-RESOURCE.openai.azure.com",
    model_id: "gpt-5.5",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Azure OpenAI GPT-5",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "azure-CONFIGURE_ME",
    base_url: "https://YOUR-RESOURCE.openai.azure.com",
    model_id: "gpt-5",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },

  // ── o-series reasoning (confirmed served) ─────────────────────────────────
  {
    name: "Azure OpenAI o3",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "azure-CONFIGURE_ME",
    base_url: "https://YOUR-RESOURCE.openai.azure.com",
    model_id: "o3",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Azure OpenAI o4 Mini",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "azure-CONFIGURE_ME",
    base_url: "https://YOUR-RESOURCE.openai.azure.com",
    model_id: "o4-mini",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },

  // ── GPT-4.1 / GPT-4o (confirmed served — originally seeded) ────────────────
  {
    name: "Azure OpenAI GPT-4.1",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "azure-CONFIGURE_ME",
    base_url: "https://YOUR-RESOURCE.openai.azure.com",
    model_id: "gpt-4.1",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Azure OpenAI GPT-4o",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "azure-CONFIGURE_ME",
    base_url: "https://YOUR-RESOURCE.openai.azure.com",
    model_id: "gpt-4o",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Azure OpenAI GPT-4o Mini",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "azure-CONFIGURE_ME",
    base_url: "https://YOUR-RESOURCE.openai.azure.com",
    model_id: "gpt-4o-mini",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },

  // ─────────────────────────────────────────────────────────────────────────
  // ARCHIVED — NOT seeded. None of the previously-seeded Azure OpenAI ids are
  // retired as of 2026-09-27 (verified against the Azure Foundry catalog dated
  // 2026-09-21, which lists live models "excluding deprecated and retired
  // models"), so this block is intentionally empty. Add any retired/withdrawn
  // deployment ids here (commented, never deleted) as the catalog changes —
  // verify at the models-sold-directly-by-azure docs URL before uncommenting.
];

export class AzureOpenAILLMSeed extends BaseSeed {
  name = "AzureOpenAILLMSeed";
  moduleName = "llm";
  order = 19;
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
    this.logSuccess(`Azure OpenAI: ${totalInserted} models seeded across ${contexts.length} organizations`);
  }
}
