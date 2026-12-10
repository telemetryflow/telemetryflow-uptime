/**
 * LLM Seed: Kimi / Moonshot AI — REAL, currently-served models only.
 * API: OpenAI-compatible at /v1 (base_url kept as-is per seed convention).
 *
 * Verified ONLINE (re-verified 2026-09-27), NOT from memory, against Moonshot's
 * official model list at https://platform.kimi.ai/docs/models
 * (redirected from platform.moonshot.ai). As of 2026-09 the served catalog is:
 * `kimi-k3` (flagship, 2026-07), `kimi-k2.7-code` + `kimi-k2.7-code-highspeed`
 * (coding, 2026-06), and `kimi-k2.6` (general-purpose, 2026-04) — all active.
 *
 * The whole kimi-k2 / kimi-k2.5 / moonshot-v1 series was DISCONTINUED (dated
 * below), and the plain / -turbo / -thinking suffixed ids in the old seed are
 * NOT in the served list — all kept ARCHIVED (commented, never deleted).
 * Re-verify at the docs URL before uncommenting any of them.
 */

import { DataSource } from "typeorm";
import { BaseSeed } from "../../../../../database/shared/BaseSeed";
import {
  type LLMProviderData,
  resolveAllLLMContexts,
  cleanupProviderType,
  insertProviders,
} from "./_shared/llm-seed-helpers";

const PROVIDER_TYPE = "kimi";

const providers: LLMProviderData[] = [
  // ── Current Moonshot / Kimi API models (confirmed served, newest first) ───
  {
    name: "Kimi K3",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-moonshot-CONFIGURE_ME",
    base_url: "https://api.moonshot.ai/v1",
    model_id: "kimi-k3",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Kimi K2.7 Code",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-moonshot-CONFIGURE_ME",
    base_url: "https://api.moonshot.ai/v1",
    model_id: "kimi-k2.7-code",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Kimi K2.7 Code Highspeed",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-moonshot-CONFIGURE_ME",
    base_url: "https://api.moonshot.ai/v1",
    model_id: "kimi-k2.7-code-highspeed",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Kimi K2.6",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "sk-moonshot-CONFIGURE_ME",
    base_url: "https://api.moonshot.ai/v1",
    model_id: "kimi-k2.6",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },

  // ─────────────────────────────────────────────────────────────────────────
  // ARCHIVED — NOT seeded. These ids are NOT in Moonshot's served model list as
  // of 2026-09-23 per https://platform.kimi.ai/docs/models. Kept here
  // (commented, not deleted) as history. Verify at the docs URL BEFORE
  // uncommenting.
  //
  //   kimi-k2.7               — not a served id (API exposes kimi-k2.7-code / -code-highspeed)
  //   kimi-k2.7-turbo         — not in the served list
  //   kimi-k2.7-thinking      — not in the served list
  //   kimi-k2.6-thinking      — not a served id (K2.6 thinking mode is via kimi-k2.6)
  //   kimi-k2.5               — DISCONTINUED 2026-08-31
  //   kimi-k2-thinking        — DISCONTINUED 2026-05-25 (k2 series)
  //   kimi-k2-0905            — DISCONTINUED 2026-05-25 (was kimi-k2-0905-preview)
  //   kimi-k2-turbo-preview   — DISCONTINUED 2026-05-25
  //   kimi-k2                 — DISCONTINUED 2026-05-25 (0711 / original k2 series)
  //   moonshot-v1-128k        — DISCONTINUED 2026-08-31
  //   moonshot-v1-32k         — DISCONTINUED 2026-08-31
  //   moonshot-v1-8k          — DISCONTINUED 2026-08-31
  //   moonshot-v1-auto        — DISCONTINUED 2026-08-31
];

export class KimiLLMSeed extends BaseSeed {
  name = "KimiLLMSeed";
  moduleName = "llm";
  order = 9;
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
    this.logSuccess(`Kimi / Moonshot: ${totalInserted} models seeded across ${contexts.length} organizations`);
  }
}
