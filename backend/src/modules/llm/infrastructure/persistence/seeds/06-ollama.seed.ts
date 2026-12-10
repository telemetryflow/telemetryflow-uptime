/**
 * LLM Seed: Ollama — REAL, currently-served library tags only.
 *
 * Every `model_id` below is a tag that still exists in the ONLINE Ollama model
 * library at https://ollama.com/library (re-verified 2026-09-27 against the
 * library index, NOT from memory). Ollama is a LOCAL model runner, so
 * "served" means the pull tag resolves in the public library.
 *
 * The previous seed carried several fabricated / non-existent tags (a `qwen3.7`
 * tier that does not exist, `:flash`/`:plus` suffixes with no such variant,
 * `llama4:*-17b`, `gemma4:9b`, `mistral-small:2603`, a bare `granite` model).
 * Those are kept ARCHIVED (commented, never deleted) at the bottom with the exact
 * reason each one 404s, and are replaced above by the real served tag. Re-verify
 * at https://ollama.com/library/<model>/tags before uncommenting any of them.
 */

import { DataSource } from "typeorm";
import { BaseSeed } from "../../../../../database/shared/BaseSeed";
import {
  type LLMProviderData,
  resolveAllLLMContexts,
  cleanupProviderType,
  insertProviders,
} from "./_shared/llm-seed-helpers";

const PROVIDER_TYPE = "ollama";

const providers: LLMProviderData[] = [
  // ── Qwen 3.x (current flagship line — all tags confirmed served) ──────────
  {
    name: "Ollama Qwen3.8 27B",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "ollama-CONFIGURE_ME",
    base_url: "http://localhost:11434/v1",
    model_id: "qwen3.8:27b",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Ollama Qwen3.6 27B",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "ollama-CONFIGURE_ME",
    base_url: "http://localhost:11434/v1",
    model_id: "qwen3.6:27b",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Ollama Qwen3.5 27B",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "ollama-CONFIGURE_ME",
    base_url: "http://localhost:11434/v1",
    model_id: "qwen3.5:27b",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Ollama Qwen3 32B",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "ollama-CONFIGURE_ME",
    base_url: "http://localhost:11434/v1",
    model_id: "qwen3:32b",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },

  // ── Llama 4 (MoE) + Llama 3.3 ─────────────────────────────────────────────
  {
    name: "Ollama Llama 4 Maverick",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "ollama-CONFIGURE_ME",
    base_url: "http://localhost:11434/v1",
    model_id: "llama4:maverick",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Ollama Llama 4 Scout",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "ollama-CONFIGURE_ME",
    base_url: "http://localhost:11434/v1",
    model_id: "llama4:scout",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Ollama Llama 3.3 70B",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "ollama-CONFIGURE_ME",
    base_url: "http://localhost:11434/v1",
    model_id: "llama3.3:70b",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },

  // ── OpenAI gpt-oss (open-weight, newly added) ─────────────────────────────
  {
    name: "Ollama gpt-oss 20B",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "ollama-CONFIGURE_ME",
    base_url: "http://localhost:11434/v1",
    model_id: "gpt-oss:20b",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },

  // ── Gemma 4 + Gemma 3 ─────────────────────────────────────────────────────
  {
    name: "Ollama Gemma 4 26B",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "ollama-CONFIGURE_ME",
    base_url: "http://localhost:11434/v1",
    model_id: "gemma4:26b",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Ollama Gemma 4 12B",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "ollama-CONFIGURE_ME",
    base_url: "http://localhost:11434/v1",
    model_id: "gemma4:12b",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Ollama Gemma 3 27B",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "ollama-CONFIGURE_ME",
    base_url: "http://localhost:11434/v1",
    model_id: "gemma3:27b",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },

  // ── DeepSeek-R1 (reasoning) ───────────────────────────────────────────────
  {
    name: "Ollama DeepSeek R1 70B",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "ollama-CONFIGURE_ME",
    base_url: "http://localhost:11434/v1",
    model_id: "deepseek-r1:70b",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Ollama DeepSeek R1 32B",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "ollama-CONFIGURE_ME",
    base_url: "http://localhost:11434/v1",
    model_id: "deepseek-r1:32b",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },

  // ── Phi-4 · Mistral Small · Granite 4 ─────────────────────────────────────
  {
    name: "Ollama Phi-4 14B",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "ollama-CONFIGURE_ME",
    base_url: "http://localhost:11434/v1",
    model_id: "phi4:14b",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: true,
  },
  {
    name: "Ollama Mistral Small 24B",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "ollama-CONFIGURE_ME",
    base_url: "http://localhost:11434/v1",
    model_id: "mistral-small:24b",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },
  {
    name: "Ollama Granite 4 3B",
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "ollama-CONFIGURE_ME",
    base_url: "http://localhost:11434/v1",
    model_id: "granite4:3b",
    model_config: JSON.stringify({ maxTokens: 8192, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  },

  // ─────────────────────────────────────────────────────────────────────────
  // ARCHIVED — NOT seeded. These model_ids do NOT resolve in the Ollama library
  // as of 2026-09-27 (re-verified against the library index; all seeded families
  // — qwen3.8/3.6/3.5/3, llama4, llama3.3, gpt-oss, gemma4/3, deepseek-r1, phi4,
  // mistral-small, granite4 — still present). Kept here (commented, not
  // deleted) as history. Verify at https://ollama.com/library/<model>/tags
  // BEFORE uncommenting any of them.
  //
  //   qwen3.7:flash       — no qwen3.7 tier exists (library goes 3.6 → 3.8) and
  //                         no `flash` tag → replaced by qwen3.8:27b
  //   qwen3.6:flash       — qwen3.6 is served but has no `flash` tag (27b/35b
  //                         variants only) → replaced by qwen3.6:27b
  //   qwen3.5:plus        — qwen3.5 is served but has no `plus` tag → qwen3.5:27b
  //   llama4:maverick-17b — not a real tag; the served tag is `llama4:maverick`
  //   llama4:scout-17b    — not a real tag; the served tag is `llama4:scout`
  //   gemma4:9b           — gemma4 has no 9b tag (e2b/e4b/12b/26b/31b) → gemma4:12b
  //   mistral-small:2603  — no `2603` tag; served tags are 22b/24b → mistral-small:24b
  //   granite:4.1-8b      — no bare `granite` model and no 8b tag; the family is
  //                         `granite4` (micro/1b/3b/7b-a1b-h/32b-a9b-h) → granite4:3b
];

export class OllamaLLMSeed extends BaseSeed {
  name = "OllamaLLMSeed";
  moduleName = "llm";
  order = 6;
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
    this.logSuccess(`Ollama: ${totalInserted} models seeded across ${contexts.length} organizations`);
  }
}
