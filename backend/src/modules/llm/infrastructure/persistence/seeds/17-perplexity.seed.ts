/**
 * LLM Seed: Perplexity — OpenAI-compatible Sonar API.
 *
 * Verified against https://docs.perplexity.ai/getting-started/models (re-checked
 * 2026-09-27, WebFetch — NOT memory). `sonar`, `sonar-pro`,
 * `sonar-reasoning-pro` and `sonar-deep-research` are the four current Sonar
 * model ids and all four stay catalogued. No ids added or removed this pass.
 */

import { DataSource } from "typeorm";
import { BaseSeed } from "../../../../../database/shared/BaseSeed";
import {
  type LLMProviderData,
  resolveAllLLMContexts,
  cleanupProviderType,
  insertProviders,
} from "./_shared/llm-seed-helpers";

const PROVIDER_TYPE = "perplexity";

const providers: LLMProviderData[] = [
  {
    name: "Perplexity Sonar Pro",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "pplx-CONFIGURE_ME",
    base_url: "https://api.perplexity.ai",
    model_id: "sonar-pro",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Perplexity Sonar",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "pplx-CONFIGURE_ME",
    base_url: "https://api.perplexity.ai",
    model_id: "sonar",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Perplexity Sonar Reasoning Pro",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "pplx-CONFIGURE_ME",
    base_url: "https://api.perplexity.ai",
    model_id: "sonar-reasoning-pro",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Perplexity Sonar Deep Research",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "pplx-CONFIGURE_ME",
    base_url: "https://api.perplexity.ai",
    model_id: "sonar-deep-research",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
];

export class PerplexityLLMSeed extends BaseSeed {
  name = "PerplexityLLMSeed";
  moduleName = "llm";
  order = 17;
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
    this.logSuccess(`Perplexity: ${totalInserted} models seeded across ${contexts.length} organizations`);
  }
}
