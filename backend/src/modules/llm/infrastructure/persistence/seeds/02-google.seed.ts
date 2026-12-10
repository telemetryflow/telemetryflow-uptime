/**
 * LLM Seed: Google Gemini — REAL, currently-served models only.
 *
 * Verified against the ONLINE catalog at
 * https://ai.google.dev/gemini-api/docs/models (re-verified 2026-09-27), NOT
 * from memory. The AI-Assistant chat failed with `404 models/gemini-3.5-pro is not
 * found for API version v1beta` even though the API-key "Test" (pinned to the
 * real gemini-2.5-flash) passed — because `gemini-3.5-pro` is NOT a served id.
 *
 * The Gemini 3.x FLASH family DOES exist and is seeded active. The ids that
 * Google does NOT serve today (gemini-3.5-pro, gemini-3.6-pro-preview,
 * gemini-3.6-flash-lite, and the shut-down gemini-3-pro-preview) are kept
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

const PROVIDER_TYPE = "google";
const BASE_URL = "https://generativelanguage.googleapis.com";
const PLACEHOLDER = "AI-CONFIGURE_ME";

const providers: LLMProviderData[] = [
  // ── Gemini 3.x (current flagship line — all confirmed served) ─────────────
  {
    name: "Google Gemini 3.8 Flash",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: PLACEHOLDER,
    base_url: BASE_URL,
    model_id: "gemini-3.8-flash",
    model_config: JSON.stringify({ maxTokens: 65536, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Google Gemini 3.7 Flash",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: PLACEHOLDER,
    base_url: BASE_URL,
    model_id: "gemini-3.7-flash",
    model_config: JSON.stringify({ maxTokens: 65536, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Google Gemini 3.6 Flash",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: PLACEHOLDER,
    base_url: BASE_URL,
    model_id: "gemini-3.6-flash",
    model_config: JSON.stringify({ maxTokens: 65536, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Google Gemini 3.5 Flash",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: PLACEHOLDER,
    base_url: BASE_URL,
    model_id: "gemini-3.5-flash",
    model_config: JSON.stringify({ maxTokens: 65536, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Google Gemini 3.5 Flash-Lite",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: PLACEHOLDER,
    base_url: BASE_URL,
    model_id: "gemini-3.5-flash-lite",
    model_config: JSON.stringify({ maxTokens: 65536, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Google Gemini 3.1 Pro Preview",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: PLACEHOLDER,
    base_url: BASE_URL,
    model_id: "gemini-3.1-pro-preview",
    model_config: JSON.stringify({ maxTokens: 65536, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Google Gemini 3.1 Flash-Lite",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: PLACEHOLDER,
    base_url: BASE_URL,
    model_id: "gemini-3.1-flash-lite",
    model_config: JSON.stringify({ maxTokens: 65536, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Google Gemini 3 Flash Preview",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: PLACEHOLDER,
    base_url: BASE_URL,
    model_id: "gemini-3-flash-preview",
    model_config: JSON.stringify({ maxTokens: 65536, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },

  // ── Gemini 2.5 (stable, still served — restricted/GA) ─────────────────────
  {
    name: "Google Gemini 2.5 Pro",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: PLACEHOLDER,
    base_url: BASE_URL,
    model_id: "gemini-2.5-pro",
    model_config: JSON.stringify({ maxTokens: 65536, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Google Gemini 2.5 Flash",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: PLACEHOLDER,
    base_url: BASE_URL,
    model_id: "gemini-2.5-flash",
    model_config: JSON.stringify({ maxTokens: 65536, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Google Gemini 2.5 Flash-Lite",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: PLACEHOLDER,
    base_url: BASE_URL,
    model_id: "gemini-2.5-flash-lite",
    model_config: JSON.stringify({ maxTokens: 65536, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },

  // ── Gemini 1.5 (legacy — real but deprecated; seeded inactive) ────────────
  // NOTE: Gemini 2.0 Flash + 2.0 Flash-Lite ARCHIVED 2026-09-27 (now in the
  // docs "Deprecated / Shut Down" table) — see the archived block at the bottom.
  {
    name: "Google Gemini 1.5 Pro",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: PLACEHOLDER,
    base_url: BASE_URL,
    model_id: "gemini-1.5-pro",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Google Gemini 1.5 Flash",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: PLACEHOLDER,
    base_url: BASE_URL,
    model_id: "gemini-1.5-flash",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },

  // ─────────────────────────────────────────────────────────────────────────
  // ARCHIVED — NOT seeded. These ids are NOT served by Google's Generative
  // Language API as of 2026-09-23 (they 404 on generateContent — `gemini-3.5-pro`
  // is the exact id that broke the AI-Assistant chat). Kept here (commented, not
  // deleted) as history. Verify at https://ai.google.dev/gemini-api/docs/models
  // BEFORE uncommenting.
  //
  //   gemini-3.5-pro          — no `-pro` variant at the 3.5 tier (404)
  //   gemini-3.6-pro-preview  — not in the served catalog
  //   gemini-3.6-flash-lite   — no `-lite` variant at the 3.6 tier
  //   gemini-3-pro-preview    — shut down / retired
  //   gemini-2.0-flash        — ARCHIVED 2026-09-27: now in the docs "Deprecated / Shut Down" table (shut down)
  //   gemini-2.0-flash-lite   — ARCHIVED 2026-09-27: now in the docs "Deprecated / Shut Down" table (shut down)
];

export class GoogleLLMSeed extends BaseSeed {
  name = "GoogleLLMSeed";
  moduleName = "llm";
  order = 2;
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
    this.logSuccess(`Google Gemini: ${totalInserted} models seeded across ${contexts.length} organizations`);
  }
}
