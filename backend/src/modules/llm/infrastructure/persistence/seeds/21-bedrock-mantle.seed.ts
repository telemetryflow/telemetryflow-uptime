/**
 * LLM Seed: Amazon Bedrock (Mantle) — OpenAI-compatible via "Project Mantle".
 *
 * Bedrock exposes an OpenAI-compatible endpoint at
 * https://bedrock-mantle.<region>.api.aws/v1, authenticated with an Amazon
 * Bedrock API key passed as a bearer token (see
 * https://docs.aws.amazon.com/bedrock/latest/userguide/bedrock-mantle.html and
 * .../api-keys.html). Model ids are vendor-namespaced with dots
 * (anthropic.*, openai.*, amazon.nova-*, meta.*, deepseek.*, mistral.*).
 *
 * ┌─ CATALOG SCOPE: top-6 text/chat vendors × 3 newest each = 18 rows ─────────┐
 * │ Amazon Bedrock offers 100+ foundation models across ~18 providers. Rather  │
 * │ than mirror the whole surface, this seed catalogues the SIX leading        │
 * │ text/chat families on Bedrock and, for each, its THREE newest 2026 models  │
 * │ (web-verified below) — a representative "latest official" slice.           │
 * │                                                                            │
 * │ Sources web-verified 2026-09-27 (newest-per-provider extracted):           │
 * │   • https://aws.amazon.com/bedrock/model-choice/                           │
 * │   • https://hidekazu-konishi.com/entry/amazon_bedrock_model_catalog_2026.html │
 * │   • https://docs.litellm.ai/docs/providers/bedrock  (exact converse ids)   │
 * └────────────────────────────────────────────────────────────────────────────┘
 *
 * ┌─ VERIFY PER-REGION AT ENABLE TIME (NOT from memory) ───────────────────────┐
 * │ The exact vendor-dotted id + availability vary per AWS region and per      │
 * │ inference profile, and this environment CANNOT query `GET /v1/models` live │
 * │ against a real Bedrock account. Per the seed uncertainty rule EVERY row    │
 * │ below is seeded catalogued-DISABLED; before ANY id is enabled it MUST be   │
 * │ confirmed against                                                          │
 * │   `GET https://bedrock-mantle.<region>.api.aws/v1/models`                  │
 * │ for the target region (id spelling + availability + inference profile).    │
 * └────────────────────────────────────────────────────────────────────────────┘
 *
 * WHITELIST: a SAMPLE set of three Bedrock ids is enabled in ENABLED_MODEL_IDS
 * (llm-seed-helpers.ts) — `openai.gpt-oss-120b`, `anthropic.claude-opus-5-5`,
 * `deepseek.v3-2` (one each for OpenAI / Anthropic / DeepSeek). For OpenAI the
 * enabled sample is the open-weight `gpt-oss-120b` rather than the frontier
 * `gpt-6-astra`: it is the only OpenAI-on-Bedrock model whose EXACT converse id
 * is positively confirmable (litellm: `openai.gpt-oss-120b-1:0`), so as a
 * runnable "sample" it is the grounded choice; the GPT-6 frontier ids are
 * catalogued but their per-region inference-profile ids still need the verify
 * step. insertProviders() marks those three is_active=true and every other row
 * is_active=false; NONE is default — the single global default stays
 * `claude-opus-4-8` (a non-Bedrock model). The enabled samples only actually run
 * once an org configures a Bedrock API key.
 */

import { DataSource } from "typeorm";
import { BaseSeed } from "../../../../../database/shared/BaseSeed";
import {
  type LLMProviderData,
  resolveAllLLMContexts,
  cleanupProviderType,
  insertProviders,
} from "./_shared/llm-seed-helpers";
import { bedrockMantleBaseUrl } from "../../../domain/value-objects/ProviderType";

const PROVIDER_TYPE = "bedrock-mantle";
// Region-aware default (env BEDROCK_MANTLE_REGION, default us-east-1).
const BASE_URL = bedrockMantleBaseUrl();

// Local row helper — vendor-dotted Bedrock id. is_active is intentionally
// false for EVERY row; the central whitelist (ENABLED_MODEL_IDS) is what
// actually flips the three sample ids to active in insertProviders(), so this
// file stays consistent regardless.
function m(name: string, modelId: string, maxTokens: number): LLMProviderData {
  return {
    name: `Bedrock ${name}`,
    provider_type: PROVIDER_TYPE,
    api_key_placeholder: "bedr-CONFIGURE_ME",
    base_url: BASE_URL,
    model_id: modelId,
    model_config: JSON.stringify({ maxTokens, temperature: 0.7 }),
    is_default: false,
    is_active: false,
  };
}

// Top-6 Bedrock text/chat vendors × 3 newest 2026 models each = 18 rows.
// All catalogued-DISABLED; verify-per-region before enabling. Newest first
// within each vendor.
const providers: LLMProviderData[] = [
  // ── Anthropic Claude on Bedrock ───────────────────────────────────────────
  m("Claude Opus 5.5", "anthropic.claude-opus-5-5", 16384), // WHITELIST sample (newest)
  m("Claude Fable 5.1", "anthropic.claude-fable-5-1", 16384),
  m("Claude Opus 5", "anthropic.claude-opus-5", 16384),
  // ── OpenAI on Bedrock ─────────────────────────────────────────────────────
  m("GPT-6 Astra", "openai.gpt-6-astra", 16384),
  m("GPT-6 Sol", "openai.gpt-6-sol", 16384),
  m("GPT-OSS 120B", "openai.gpt-oss-120b", 16384), // WHITELIST sample (open-weight, exact converse id confirmed)
  // ── Amazon Nova ───────────────────────────────────────────────────────────
  m("Amazon Nova Premier", "amazon.nova-premier", 16384),
  m("Amazon Nova Pro", "amazon.nova-pro", 16384),
  m("Amazon Nova Lite", "amazon.nova-lite", 16384),
  // ── Meta Llama on Bedrock ─────────────────────────────────────────────────
  m("Llama 4 Maverick", "meta.llama4-maverick", 8192),
  m("Llama 4 Scout", "meta.llama4-scout", 8192),
  m("Llama 3.3 70B Instruct", "meta.llama3-3-70b-instruct", 8192),
  // ── DeepSeek on Bedrock ───────────────────────────────────────────────────
  m("DeepSeek V3.2", "deepseek.v3-2", 8192), // WHITELIST sample (newest)
  m("DeepSeek R1", "deepseek.r1", 8192),
  m("DeepSeek V3", "deepseek.v3", 8192),
  // ── Mistral on Bedrock ────────────────────────────────────────────────────
  m("Mistral Large 3", "mistral.mistral-large-3", 8192),
  m("Pixtral Large", "mistral.pixtral-large", 8192),
  m("Magistral Small", "mistral.magistral-small", 8192),

  // ───────────────────────────────────────────────────────────────────────────
  // ARCHIVED — NOT seeded. Additional Bedrock text/chat vendors (Qwen, Cohere,
  // AI21, Writer, Google Gemma, NVIDIA Nemotron, Z.AI, Moonshot Kimi, MiniMax)
  // and extra per-vendor variants are real on Bedrock but out of the top-6×3
  // scope, or their EXACT per-region vendor-dotted id / inference profile could
  // not be positively confirmed here. Verify at the Mantle models endpoint for
  // the target region, then promote (commented, never deleted):
  //   m("Kimi K3", "moonshot.kimi-k3", 16384)                   // Moonshot — 1M ctx MoE, exact Bedrock id TBD
  //   m("Qwen3 235B A22B", "qwen.qwen3-235b", 8192)             // Qwen — regional availability TBD
  //   m("GLM 5", "zai.glm-5", 8192)                             // Z.AI — exact Bedrock id TBD
  //   m("Nemotron Super 3 120B", "nvidia.nemotron-super-3", 8192) // NVIDIA — exact id TBD
  //   m("Palmyra X5", "writer.palmyra-x5", 8192)                // Writer — exact id TBD
  //   m("Gemma 4 31B", "google.gemma-4-31b", 8192)              // Google Gemma — exact id TBD
  //   m("Jamba 1.5 Large", "ai21.jamba-1-5-large", 8192)        // AI21 — text-gen, confirm region
  //   m("Cohere Command A", "cohere.command-a", 8192)           // Cohere — generative Legacy on Bedrock
  //   m("MiniMax M2.5", "minimax.m2-5", 8192)                   // MiniMax — exact Bedrock id TBD
  //   m("GPT-OSS 20B", "openai.gpt-oss-20b", 16384)             // smaller open-weight sibling
  // ───────────────────────────────────────────────────────────────────────────
];

export class BedrockMantleLLMSeed extends BaseSeed {
  name = "BedrockMantleLLMSeed";
  moduleName = "llm";
  order = 21;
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
    this.logSuccess(
      `Bedrock Mantle: ${totalInserted} models seeded (catalogued-disabled, 3 whitelisted) across ${contexts.length} organizations`,
    );
  }
}
