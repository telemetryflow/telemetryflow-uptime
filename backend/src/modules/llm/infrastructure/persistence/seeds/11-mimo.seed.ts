/**
 * LLM Seed: Xiaomi MiMo — REAL, currently-served models only.
 *
 * Verified 2026-09-27 against the ONLINE Xiaomi MiMo docs
 * (https://mimo.mi.com/docs/en-US/updates/model) + github.com/XiaomiMiMo, NOT
 * from memory. The MiMo-V2.6 series (released 2026-09-22) is confirmed as three
 * served ids: `mimo-v2.6-pro`, `mimo-v2.6-flash`, and the newly-added
 * `mimo-v2.6-pro-ultraspeed`. mimo-v2.6-flash is flipped active (it is a
 * confirmed current V2.6 served model).
 *
 * UNCERTAINTY RULE: the bare `mimo-v2.6`, the V2.5/V2 snapshots and the `-7b`
 * open weights could not be POSITIVELY confirmed retired, so they are left
 * exactly as-is (already inactive) rather than archived.
 * API: https://api.xiaomimimo.com/v1 (OpenAI-compatible); console at
 * https://platform.xiaomimimo.com. Verified 2026-09-27.
 */

import { DataSource } from "typeorm";
import { BaseSeed } from "../../../../../database/shared/BaseSeed";
import {
  type LLMProviderData,
  resolveAllLLMContexts,
  cleanupProviderType,
  insertProviders,
} from "./_shared/llm-seed-helpers";

const PROVIDER_TYPE = "mimo";

const providers: LLMProviderData[] = [
  {
    name: "Xiaomi MiMo-V2.6 Pro",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "mimo-CONFIGURE_ME",
    base_url: "https://api.xiaomimimo.com/v1",
    model_id: "mimo-v2.6-pro",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Xiaomi MiMo-V2.6 Pro UltraSpeed",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "mimo-CONFIGURE_ME",
    base_url: "https://api.xiaomimimo.com/v1",
    model_id: "mimo-v2.6-pro-ultraspeed",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Xiaomi MiMo-V2.5 Pro",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "mimo-CONFIGURE_ME",
    base_url: "https://api.xiaomimimo.com/v1",
    model_id: "mimo-v2.5-pro",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Xiaomi MiMo-V2.5",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "mimo-CONFIGURE_ME",
    base_url: "https://api.xiaomimimo.com/v1",
    model_id: "mimo-v2.5",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Xiaomi MiMo-V2-Omni",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "mimo-CONFIGURE_ME",
    base_url: "https://api.xiaomimimo.com/v1",
    model_id: "mimo-v2-omni",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Xiaomi MiMo-V2-Pro",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "mimo-CONFIGURE_ME",
    base_url: "https://api.xiaomimimo.com/v1",
    model_id: "mimo-v2-pro",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Xiaomi MiMo-V2-Flash",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "mimo-CONFIGURE_ME",
    base_url: "https://api.xiaomimimo.com/v1",
    model_id: "mimo-v2-flash",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Xiaomi MiMo-V2-TTS",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "mimo-CONFIGURE_ME",
    base_url: "https://api.xiaomimimo.com/v1",
    model_id: "mimo-v2-tts",
    model_config: JSON.stringify({ maxTokens: 4096, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Xiaomi MiMo-7B",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "mimo-CONFIGURE_ME",
    base_url: "https://api.xiaomimimo.com/v1",
    model_id: "mimo-7b",
    model_config: JSON.stringify({ maxTokens: 4096, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Xiaomi MiMo-VL-7B",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "mimo-CONFIGURE_ME",
    base_url: "https://api.xiaomimimo.com/v1",
    model_id: "mimo-vl-7b",
    model_config: JSON.stringify({ maxTokens: 4096, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Xiaomi MiMo-V2.5 Lite",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "mimo-CONFIGURE_ME",
    base_url: "https://api.xiaomimimo.com/v1",
    model_id: "mimo-v2.5-lite",
    model_config: JSON.stringify({ maxTokens: 4096, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Xiaomi MiMo-7B-0321",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "mimo-CONFIGURE_ME",
    base_url: "https://api.xiaomimimo.com/v1",
    model_id: "mimo-7b-0321",
    model_config: JSON.stringify({ maxTokens: 4096, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Xiaomi MiMo-V2.6",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "mimo-CONFIGURE_ME",
    base_url: "https://api.xiaomimimo.com/v1",
    model_id: "mimo-v2.6",
    model_config: JSON.stringify({ maxTokens: 16384, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Xiaomi MiMo-V2.6 Flash",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "mimo-CONFIGURE_ME",
    base_url: "https://api.xiaomimimo.com/v1",
    model_id: "mimo-v2.6-flash",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Xiaomi MiMo-V2.6 Lite",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "mimo-CONFIGURE_ME",
    base_url: "https://api.xiaomimimo.com/v1",
    model_id: "mimo-v2.6-lite",
    model_config: JSON.stringify({ maxTokens: 4096, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },

  // ─────────────────────────────────────────────────────────────────────────
  // ARCHIVED — NONE. As of the 2026-09-23 verification, no seeded MiMo model_id
  // could be POSITIVELY confirmed retired on the Xiaomi MiMo docs/GitHub. The
  // bare mimo-v2.6, the V2.5/V2 snapshots and the -7b open weights remain
  // (already inactive) per the uncertainty rule. Re-verify at
  // https://mimo.mi.com/docs/en-US/updates/model before removing any.
];

export class MimoLLMSeed extends BaseSeed {
  name = "MimoLLMSeed";
  moduleName = "llm";
  order = 11;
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
    this.logSuccess(`Xiaomi MiMo: ${totalInserted} models seeded across ${contexts.length} organizations`);
  }
}
