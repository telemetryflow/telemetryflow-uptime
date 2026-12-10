/**
 * LLM Seed: Mistral AI — REAL, currently-served models only.
 *
 * Verified against the ONLINE catalog at
 * https://docs.mistral.ai/getting-started/models/ (re-verified 2026-09-27), NOT
 * from memory. The "current" generalist/code lineup there is: Mistral Medium 3.5
 * (v26.04), Mistral Small 4 (v26.03), Mistral Large 3 (v25.12), Ministral 3
 * 14B/8B/3B (v25.12) and Codestral (v25.08) — these are seeded ACTIVE with their
 * versioned date-code ids (YYMM, Mistral's real convention).
 *
 * Fixes: the seed previously shipped "Mistral Medium 3.6" (model_id
 * `mistral-medium-3-6`) as the ONLY active model — that model does NOT exist in
 * Mistral's catalog (newest served Medium is 3.5) and the dotted id is not a
 * served string; it is ARCHIVED below. "Mistral Medium 3.5" was corrected from
 * the non-served placeholder id `mistral-medium-3-5` to the versioned
 * `mistral-medium-2604` (v26.04) and activated.
 *
 * Positively-confirmed DEPRECATED ids (Mistral's official "Deprecated Models"
 * table) — Medium 3.1 `mistral-medium-2508`, Large 2.1 `mistral-large-2411`,
 * Devstral 2 `devstral-2512` — are ARCHIVED (commented, never deleted) at the
 * bottom. Re-verify at the docs URL before uncommenting.
 *
 * UNCERTAIN (left inactive & unchanged, not archived): Mistral Large 3.1
 * (`mistral-large-2601`), Mistral Small 4.1 (`mistral-small-2606`) and Codestral
 * 3 (`codestral-2512`) are not in the current catalog table but are NOT in the
 * Deprecated table either — could not positively confirm removal, so kept.
 *
 * API: https://docs.mistral.ai — OpenAI-compatible at /v1
 */

import { DataSource } from "typeorm";
import { BaseSeed } from "../../../../../database/shared/BaseSeed";
import {
  type LLMProviderData,
  resolveAllLLMContexts,
  cleanupProviderType,
  insertProviders,
} from "./_shared/llm-seed-helpers";

const PROVIDER_TYPE = "mistral";

const providers: LLMProviderData[] = [
  // ── Current, served lineup (docs.mistral.ai — newest first) ───────────────
  {
    name: "Mistral Medium 3.5",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-mistral-CONFIGURE_ME",
    base_url: "https://api.mistral.ai/v1",
    model_id: "mistral-medium-2604",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Mistral Small 4",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-mistral-CONFIGURE_ME",
    base_url: "https://api.mistral.ai/v1",
    model_id: "mistral-small-2603",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Mistral Large 3",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-mistral-CONFIGURE_ME",
    base_url: "https://api.mistral.ai/v1",
    model_id: "mistral-large-2512",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Mistral Codestral (25.08)",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-mistral-CONFIGURE_ME",
    base_url: "https://api.mistral.ai/v1",
    model_id: "codestral-2508",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.5 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Mistral Ministral 3 14B",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-mistral-CONFIGURE_ME",
    base_url: "https://api.mistral.ai/v1",
    model_id: "ministral-14b-2512",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Mistral Ministral 3 8B",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-mistral-CONFIGURE_ME",
    base_url: "https://api.mistral.ai/v1",
    model_id: "ministral-8b-2512",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Mistral Ministral 3 3B",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-mistral-CONFIGURE_ME",
    base_url: "https://api.mistral.ai/v1",
    model_id: "ministral-3b-2512",
    model_config: JSON.stringify({ maxTokens: 4096, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },

  // ── Uncertain (not in current catalog table, but NOT confirmed deprecated) ─
  //    Left inactive & unchanged per the uncertainty rule — re-verify at docs.
  {
    name: "Mistral Large 3.1",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-mistral-CONFIGURE_ME",
    base_url: "https://api.mistral.ai/v1",
    model_id: "mistral-large-2601",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Mistral Small 4.1",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-mistral-CONFIGURE_ME",
    base_url: "https://api.mistral.ai/v1",
    model_id: "mistral-small-2606",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Mistral Codestral 3",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-mistral-CONFIGURE_ME",
    base_url: "https://api.mistral.ai/v1",
    model_id: "codestral-2512",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.5 }),
    is_default: false,
    is_active: false,
  },

  // ─────────────────────────────────────────────────────────────────────────
  // ARCHIVED — NOT seeded. Kept here (commented, not deleted) as history.
  // Verify at https://docs.mistral.ai/getting-started/models/ BEFORE uncommenting.
  //
  //   mistral-medium-3-6  (Mistral Medium 3.6) — model does NOT exist; newest
  //                        served Medium is 3.5 (v26.04). Dotted id is not a
  //                        served string (would 404). Was wrongly the only active model.
  //   mistral-medium-2508 (Mistral Medium 3.1) — listed under "Deprecated Models"
  //   mistral-large-2411  (Mistral Large 2.1)  — listed under "Deprecated Models"
  //   devstral-2512       (Mistral Devstral 2) — listed under "Deprecated Models"
];

export class MistralLLMSeed extends BaseSeed {
  name = "MistralLLMSeed";
  moduleName = "llm";
  order = 7;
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
    this.logSuccess(`Mistral AI: ${totalInserted} models seeded across ${contexts.length} organizations`);
  }
}
