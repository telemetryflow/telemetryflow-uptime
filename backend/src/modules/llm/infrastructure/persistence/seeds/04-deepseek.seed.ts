/**
 * LLM Seed: DeepSeek — REAL, currently-served API models only.
 *
 * Verified ONLINE (re-verified 2026-09-27), NOT from memory, against DeepSeek's
 * official docs:
 *   - Models & Pricing: https://api-docs.deepseek.com/quick_start/pricing
 *   - Change Log:       https://api-docs.deepseek.com/updates/
 *
 * As of 2026-09 the DeepSeek API serves exactly TWO first-class model IDs —
 * `deepseek-flash` (→ DeepSeek-V4.1-Flash, released 2026-09-10, native image
 * input) and `deepseek-v4-pro` (GA; API service continued past 2026-09-14).
 * `deepseek-v4-flash` is retained only as a still-accepted compatibility alias
 * that DeepSeek routes to V4.1-Flash, so it is seeded active.
 *
 * The legacy IDs `deepseek-chat` and `deepseek-reasoner` were formally
 * DISCONTINUED on 2026-07-24, and the V3.x / R1 / speculative V4.1-Pro / R2 IDs
 * are NOT in the served catalog — all kept ARCHIVED (commented, never deleted)
 * at the bottom. Re-verify at the docs URLs before uncommenting any of them.
 *
 * Re-verification 2026-09-27: the pricing table still serves exactly
 * `deepseek-flash` (→ V4.1-Flash) and `deepseek-v4-pro`, with `deepseek-v4-flash`
 * a still-accepted legacy alias — no change to the seeded set.
 */

import { DataSource } from "typeorm";
import { BaseSeed } from "../../../../../database/shared/BaseSeed";
import {
  type LLMProviderData,
  resolveAllLLMContexts,
  cleanupProviderType,
  insertProviders,
} from "./_shared/llm-seed-helpers";

const PROVIDER_TYPE = "deepseek";

const providers: LLMProviderData[] = [
  // ── Current DeepSeek API models (confirmed served, newest first) ──────────
  {
    name: "DeepSeek V4.1 Flash",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-CONFIGURE_ME",
    base_url: "https://api.deepseek.com",
    model_id: "deepseek-flash",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "DeepSeek V4 Pro",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-CONFIGURE_ME",
    base_url: "https://api.deepseek.com",
    model_id: "deepseek-v4-pro",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    // Retained compatibility alias — DeepSeek still accepts `deepseek-v4-flash`
    // and routes it to V4.1-Flash (docs changelog 2026-09-10).
    name: "DeepSeek V4 Flash",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-CONFIGURE_ME",
    base_url: "https://api.deepseek.com",
    model_id: "deepseek-v4-flash",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },

  // ─────────────────────────────────────────────────────────────────────────
  // ARCHIVED — NOT seeded. These ids are NOT served by the DeepSeek API as of
  // 2026-09-23 per https://api-docs.deepseek.com/quick_start/pricing and
  // /updates/. Kept here (commented, not deleted) as history. Verify at the
  // docs URLs BEFORE uncommenting.
  //
  //   deepseek-chat            — DISCONTINUED 2026-07-24 (was V3.2 non-thinking; 3-month notice 2026-04-24)
  //   deepseek-reasoner        — DISCONTINUED 2026-07-24 (was V3.2 thinking mode)
  //   deepseek-v4.1-pro        — not a served API id (API exposes `deepseek-v4-pro` only)
  //   deepseek-v3.2-speciale   — not in the served catalog
  //   deepseek-v3.2            — not a served API id (V3.2 was reached via deepseek-chat, now retired)
  //   deepseek-v3.2-exp        — not a served API id
  //   deepseek-v3.1-terminus   — not in the served catalog (superseded by V4)
  //   deepseek-chat-v3.1       — not a served API id
  //   deepseek-r1-0528         — R1 retired from the hosted API (open-weight only)
  //   deepseek-v4.1            — not a served API id
  //   deepseek-v4.1-flash      — not a served API id (served id is `deepseek-flash`)
  //   deepseek-r2-0715         — no such served model
];

export class DeepSeekLLMSeed extends BaseSeed {
  name = "DeepSeekLLMSeed";
  moduleName = "llm";
  order = 4;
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
    this.logSuccess(`DeepSeek: ${totalInserted} models seeded across ${contexts.length} organizations`);
  }
}
