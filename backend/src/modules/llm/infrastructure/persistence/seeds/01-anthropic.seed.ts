/**
 * LLM Seed: Anthropic Claude — REAL, currently-served models only.
 *
 * Verified against the ONLINE catalog at
 * https://platform.claude.com/docs/en/about-claude/models/overview and
 * .../models/model-ids-and-versions (re-verified 2026-09-27), NOT from memory.
 * Re-verification 2026-09-27: the full seeded lineup (Fable 5.1, Opus 5.5/5,
 * Sonnet 5, Fable 5, Opus 4.8/4.7/4.6/4.5, Sonnet 4.6/4.5, Haiku 4.5) is still
 * listed as current or "Legacy models (still available)" — nothing archived.
 *
 * Current lineup: Claude Fable 5.1, Claude Opus 5.5, Claude Sonnet 5,
 * Claude Haiku 4.5. Legacy-but-still-served: Fable 5, Opus 5, Opus 4.8/4.7/4.6/4.5,
 * Sonnet 4.6/4.5, Haiku 4.5 (dated snapshot). The Sonnet line went 4.6 → 5 (there
 * is NO Sonnet 4.7); the Haiku line is 4.5 (there is NO Haiku 4.6/4.7); "-fast" is
 * NOT a model id (fast mode is the `speed:"fast"` request param, and Opus 4.7 fast
 * mode was removed). Those fabricated ids are ARCHIVED (commented, never deleted)
 * at the bottom — re-verify at the docs URL before uncommenting any of them.
 *
 * The ONE global default stays on Opus 4.8 (`claude-opus-4-8`) — still served, so
 * the default flag was NOT moved even though Opus 5.5 now exists. Codenamed ids
 * (claude-fable-1, claude-mythos-preview) are internal/unlisted; left active and
 * flagged unverifiable rather than archived.
 */

import { DataSource } from "typeorm";
import { BaseSeed } from "../../../../../database/shared/BaseSeed";
import {
  type LLMProviderData,
  resolveAllLLMContexts,
  cleanupProviderType,
  insertProviders,
} from "./_shared/llm-seed-helpers";

const PROVIDER_TYPE = "anthropic";

const providers: LLMProviderData[] = [
  // ── Current lineup (confirmed served at the docs URL, 2026-09-23) ─────────
  {
    name: "Anthropic Claude Fable 5.1",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-ant-CONFIGURE_ME",
    base_url: "https://api.anthropic.com",
    model_id: "claude-fable-5-1",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0, topP: 1 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Anthropic Claude Opus 5.5",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-ant-CONFIGURE_ME",
    base_url: "https://api.anthropic.com",
    model_id: "claude-opus-5-5",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0, topP: 1 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Anthropic Claude Opus 5",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-ant-CONFIGURE_ME",
    base_url: "https://api.anthropic.com",
    model_id: "claude-opus-5",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0, topP: 1 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Anthropic Claude Sonnet 5",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-ant-CONFIGURE_ME",
    base_url: "https://api.anthropic.com",
    model_id: "claude-sonnet-5",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0, topP: 1 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Anthropic Claude Fable 5",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-ant-CONFIGURE_ME",
    base_url: "https://api.anthropic.com",
    model_id: "claude-fable-5",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0, topP: 1 }),
    is_default: false,
    is_active: true,
  },

  // ── Codenamed / internal (NOT in public docs — UNVERIFIABLE, kept active) ──
  {
    name: "Anthropic Claude Fable 1",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-ant-CONFIGURE_ME",
    base_url: "https://api.anthropic.com",
    model_id: "claude-fable-1",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0, topP: 1 }),
    // Single global default is Anthropic Claude Opus 4.8 (below); Fable is not default.
    is_default: false,
    is_active: true,
  },
  {
    name: "Anthropic Claude Mythos Preview",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-ant-CONFIGURE_ME",
    base_url: "https://api.anthropic.com",
    model_id: "claude-mythos-preview",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0, topP: 1 }),
    is_default: false,
    is_active: true,
  },

  // ── The ONE global default — Opus 4.8, still served (default NOT moved) ────
  {
    name: "Anthropic Claude Opus 4.8",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-ant-CONFIGURE_ME",
    base_url: "https://api.anthropic.com",
    model_id: "claude-opus-4-8",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0, topP: 1 }),
    is_default: true,
    is_active: true,
  },

  // ── Legacy but still served (docs "Legacy models (still available)") ──────
  {
    name: "Anthropic Claude Opus 4.7",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-ant-CONFIGURE_ME",
    base_url: "https://api.anthropic.com",
    model_id: "claude-opus-4-7",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0, topP: 1 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Anthropic Claude Opus 4.6",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-ant-CONFIGURE_ME",
    base_url: "https://api.anthropic.com",
    model_id: "claude-opus-4-6",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0, topP: 1 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Anthropic Claude Sonnet 4.6",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-ant-CONFIGURE_ME",
    base_url: "https://api.anthropic.com",
    model_id: "claude-sonnet-4-6",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0, topP: 1 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Anthropic Claude Opus 4.5",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-ant-CONFIGURE_ME",
    base_url: "https://api.anthropic.com",
    model_id: "claude-opus-4-5",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Anthropic Claude Sonnet 4.5",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-ant-CONFIGURE_ME",
    base_url: "https://api.anthropic.com",
    model_id: "claude-sonnet-4-5-20250929",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Anthropic Claude Haiku 4.5",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-ant-CONFIGURE_ME",
    base_url: "https://api.anthropic.com",
    model_id: "claude-haiku-4-5",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Anthropic Claude Haiku 4.5 (Oct 2025)",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-ant-CONFIGURE_ME",
    base_url: "https://api.anthropic.com",
    model_id: "claude-haiku-4-5-20251001",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    // Claude Sonnet 4 (May 2025). Not in the docs "still available" legacy list;
    // could not positively confirm retirement, so left as-is per uncertainty rule.
    name: "Anthropic Claude Sonnet 4",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-ant-CONFIGURE_ME",
    base_url: "https://api.anthropic.com",
    model_id: "claude-sonnet-4-20250514",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },

  // ─────────────────────────────────────────────────────────────────────────
  // ARCHIVED — NOT seeded. These ids are NOT served by Anthropic as of
  // 2026-09-23 (not in the docs lineup or the "Legacy models (still available)"
  // list). Kept here (commented, not deleted) as history. Verify at
  // https://platform.claude.com/docs/en/about-claude/models/overview BEFORE
  // uncommenting.
  //
  //   claude-sonnet-4-7   — never released; Sonnet line went 4.6 → 5 (no 4.7)
  //   claude-haiku-4-7    — never released; Haiku line is 4.5 (no 4.6/4.7)
  //   claude-haiku-4-6    — never released; Haiku line is 4.5 (no 4.6/4.7)
  //   claude-opus-4-7-fast — no "-fast" model id; fast mode is the speed:"fast"
  //                          request param, and Opus 4.7 fast mode was removed
  //   claude-opus-4-6-fast — no "-fast" model id; fast mode is a request param,
  //                          not a distinct model
];

export class AnthropicLLMSeed extends BaseSeed {
  name = "AnthropicLLMSeed";
  moduleName = "llm";
  order = 1;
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
    this.logSuccess(`Anthropic Claude: ${totalInserted} models seeded across ${contexts.length} organizations`);
  }
}
