/**
 * LLM Seed: xAI Grok — REAL, currently-served models only.
 *
 * Verified against the ONLINE catalog at https://docs.x.ai/docs/models
 * (re-verified 2026-09-27), NOT from memory. The current served TEXT models are:
 * grok-4.7, grok-4.6, grok-4.5, grok-4.3, grok-4.20-0309-reasoning,
 * grok-4.20-0309-non-reasoning, grok-4.20-multi-agent-0309 and grok-build-0.1 —
 * all seeded ACTIVE. (Image/video/voice models such as grok-imagine-* are not
 * chat/LLM providers and are intentionally not seeded here.)
 *
 * Fixes:
 *   - `grok-4.4` was the ONLY active model but is NOT in the served catalog
 *     (its neighbours 4.3 and 4.5 ARE served, 4.4 is absent) → ARCHIVED. The
 *     4.4 fast/mini variants go with it.
 *   - `grok-4.20-multi-agent` is not a served id; the catalog serves
 *     `grok-4.20-multi-agent-0309` → old id ARCHIVED, correct id ADDED active.
 *   - grok-4.7 / grok-4.6 / grok-build-0.1 added (newly served).
 *
 * UNCERTAIN (left inactive & unchanged, not archived): grok-4-1-fast-reasoning,
 * grok-4-1-fast-non-reasoning, grok-3, grok-3-mini, grok-2, grok-2-mini — not in
 * the current pricing table, but legacy tiers are often omitted there, so
 * removal could not be positively confirmed. Re-verify at the docs URL.
 *
 * API: https://docs.x.ai — OpenAI-compatible at /v1
 */

import { DataSource } from "typeorm";
import { BaseSeed } from "../../../../../database/shared/BaseSeed";
import {
  type LLMProviderData,
  resolveAllLLMContexts,
  cleanupProviderType,
  insertProviders,
} from "./_shared/llm-seed-helpers";

const PROVIDER_TYPE = "grok";

const providers: LLMProviderData[] = [
  // ── Current, served text models (docs.x.ai — newest first) ────────────────
  {
    name: "xAI Grok 4.7",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "xai-CONFIGURE_ME",
    base_url: "https://api.x.ai/v1",
    model_id: "grok-4.7",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "xAI Grok 4.6",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "xai-CONFIGURE_ME",
    base_url: "https://api.x.ai/v1",
    model_id: "grok-4.6",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "xAI Grok 4.5",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "xai-CONFIGURE_ME",
    base_url: "https://api.x.ai/v1",
    model_id: "grok-4.5",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "xAI Grok 4.3",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "xai-CONFIGURE_ME",
    base_url: "https://api.x.ai/v1",
    model_id: "grok-4.3",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "xAI Grok 4.20 Multi-Agent",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "xai-CONFIGURE_ME",
    base_url: "https://api.x.ai/v1",
    model_id: "grok-4.20-multi-agent-0309",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "xAI Grok 4.20 Reasoning",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "xai-CONFIGURE_ME",
    base_url: "https://api.x.ai/v1",
    model_id: "grok-4.20-0309-reasoning",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "xAI Grok 4.20 Non-Reasoning",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "xai-CONFIGURE_ME",
    base_url: "https://api.x.ai/v1",
    model_id: "grok-4.20-0309-non-reasoning",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "xAI Grok Build 0.1",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "xai-CONFIGURE_ME",
    base_url: "https://api.x.ai/v1",
    model_id: "grok-build-0.1",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },

  // ── Uncertain legacy (not in current catalog table, removal unconfirmed) ──
  //    Left inactive & unchanged per the uncertainty rule — re-verify at docs.
  {
    name: "xAI Grok 4.1 Fast Reasoning",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "xai-CONFIGURE_ME",
    base_url: "https://api.x.ai/v1",
    model_id: "grok-4-1-fast-reasoning",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "xAI Grok 4.1 Fast Non-Reasoning",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "xai-CONFIGURE_ME",
    base_url: "https://api.x.ai/v1",
    model_id: "grok-4-1-fast-non-reasoning",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "xAI Grok 3",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "xai-CONFIGURE_ME",
    base_url: "https://api.x.ai/v1",
    model_id: "grok-3",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "xAI Grok 3 Mini",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "xai-CONFIGURE_ME",
    base_url: "https://api.x.ai/v1",
    model_id: "grok-3-mini",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "xAI Grok 2",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "xai-CONFIGURE_ME",
    base_url: "https://api.x.ai/v1",
    model_id: "grok-2",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "xAI Grok 2 Mini",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "xai-CONFIGURE_ME",
    base_url: "https://api.x.ai/v1",
    model_id: "grok-2-mini",
    model_config: JSON.stringify({ maxTokens: 4096, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },

  // ─────────────────────────────────────────────────────────────────────────
  // ARCHIVED — NOT seeded. Kept here (commented, not deleted) as history.
  // Verify at https://docs.x.ai/docs/models BEFORE uncommenting.
  //
  //   grok-4.4                  — NOT in the served catalog (4.3 and 4.5 ARE
  //                               served, 4.4 is absent → replaced). Was wrongly
  //                               the only active model.
  //   grok-4.4-fast             — 4.4 line not served (superseded by 4.5/4.6/4.7)
  //   grok-4.4-mini             — 4.4 line not served (superseded by 4.5/4.6/4.7)
  //   grok-4.20-multi-agent     — not a served id; served id is
  //                               grok-4.20-multi-agent-0309 (added active above)
];

export class GrokLLMSeed extends BaseSeed {
  name = "GrokLLMSeed";
  moduleName = "llm";
  order = 8;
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
    this.logSuccess(`xAI Grok: ${totalInserted} models seeded across ${contexts.length} organizations`);
  }
}
