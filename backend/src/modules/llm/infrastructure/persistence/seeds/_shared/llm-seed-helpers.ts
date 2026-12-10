/**
 * LLM Seed Shared Helpers
 *
 * Shared types, encryption, and lookup utilities used by all LLM provider seeds.
 */

import { DataSource } from "typeorm";
import { randomUUID } from "crypto";
import * as crypto from "crypto";
import {
  BRAND_IDENTITY,
} from "../../../../../../database/shared/SeedTenancy";

/**
 * BYOLLM ENABLED-MODEL WHITELIST — platform standard, IDENTICAL for EVERY org.
 *
 * Only these model ids are seeded `is_active = true`; every other catalogued
 * model is inserted disabled. Exactly ONE default (Opus 4.8). Enforced centrally
 * in insertProviders() so:
 *   - a reseed can never revert the enabled set back to the catalog defaults, and
 *   - each provider seed's own is_active/is_default values can't drift it.
 * To change the enabled set, edit ONLY this list.
 */
export const ENABLED_MODEL_IDS = new Set<string>([
  "claude-opus-4-8",
  "claude-opus-4-7",
  "claude-opus-4-6",
  "gemini-3.8-flash",
  "gemini-3.7-flash",
  "gemini-3.6-flash",
  // Amazon Bedrock (Mantle) sample set — one per vendor, ENABLED but never
  // default. Ids must match rows in 21-bedrock-mantle.seed.ts; they only run
  // once an org configures a Bedrock API key, and are "verify-per-region".
  "openai.gpt-oss-120b", // OpenAI (open-weight, exact Bedrock converse id confirmed) via Bedrock
  "anthropic.claude-opus-5-5", // Claude (newest) via Bedrock
  "deepseek.v3-2", // DeepSeek (newest) via Bedrock
]);
export const DEFAULT_ENABLED_MODEL_ID = "claude-opus-4-8";


/** Standalone AES-256-GCM encrypt (matches LLMEncryptionService) */
export function encryptApiKey(
  plaintext: string,
  encryptionKey: string,
): string {
  const key = crypto.createHash("sha256").update(encryptionKey).digest();
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  let encrypted = cipher.update(plaintext, "utf8", "hex");
  encrypted += cipher.final("hex");
  const authTag = cipher.getAuthTag();
  return Buffer.concat([iv, authTag, Buffer.from(encrypted, "hex")]).toString(
    "base64",
  );
}

export interface LLMProviderData {
  name: string;
  provider_type: string;
  api_key_placeholder: string;
  base_url: string;
  model_id: string;
  model_config: string;
  is_default: boolean;
  is_active: boolean;
}

export interface LLMOrgContext {
  organizationId: string;
  superAdminId: string;
  encryptionKey: string;
}

/** Resolve org + super admin + encryption key — returns null if prerequisites missing */
export async function resolveLLMContext(
  dataSource: DataSource,
  findRecord: <T>(
    ds: DataSource,
    table: string,
    where: Record<string, string>,
  ) => Promise<T | null>,
  logError: (msg: string) => void,
): Promise<LLMOrgContext | null> {
  const contexts = await resolveAllLLMContexts(dataSource, findRecord, logError);
  return contexts.length > 0 ? contexts[0] : null;
}

/** Resolve ALL orgs + super admin + encryption key — returns array for multi-org seeding */
export async function resolveAllLLMContexts(
  dataSource: DataSource,
  findRecord: <T>(
    ds: DataSource,
    table: string,
    where: Record<string, string>,
  ) => Promise<T | null>,
  logError: (msg: string) => void,
): Promise<LLMOrgContext[]> {
  // No hardcoded fallback: a publicly-known key in source would silently become
  // the encryption key in any environment that forgets to configure it
  // (AUDIT 2026-09-27 LOW). The .env.example value is a DEV SAMPLE only —
  // production must set its own LLM_ENCRYPTION_KEY (or reuse ENCRYPTION_KEY).
  const encryptionKey =
    process.env.LLM_ENCRYPTION_KEY || process.env.ENCRYPTION_KEY || "";
  if (!encryptionKey) {
    throw new Error(
      "LLM_ENCRYPTION_KEY (or ENCRYPTION_KEY) must be set to seed LLM providers — refusing to fall back to a hardcoded key.",
    );
  }

  // The BYOLLM catalog + enabled-whitelist must be IDENTICAL across EVERY
  // organization, so seed ALL active orgs (not just the SEED_ORGANIZATIONS
  // non-demo subset — that left new/demo/training orgs without providers, and a
  // reseed reset only the primary org). created_by uses the global platform
  // super-admin (llm_providers.created_by has no FK), and the encryption key is
  // global, so any org can be seeded uniformly.
  const superAdmin = await findRecord<{ id: string }>(dataSource, "users", {
    email: BRAND_IDENTITY.superAdminEmail, // brand-aware (SeedTenancy)
  });
  if (!superAdmin) {
    logError("Super admin user not found. Run DefaultUsersSeed first.");
    return [];
  }

  const orgs: Array<{ organization_id: string }> = await dataSource.query(
    `SELECT organization_id FROM organizations WHERE is_active = true`,
  );
  if (!orgs || orgs.length === 0) {
    logError("No active organizations found, skipping LLM seeds.");
    return [];
  }

  return orgs.map((o) => ({
    organizationId: o.organization_id,
    superAdminId: superAdmin.id,
    encryptionKey,
  }));
}

/** Delete conversations + providers for a specific provider_type within an org */
export async function cleanupProviderType(
  dataSource: DataSource,
  organizationId: string,
  providerType: string,
): Promise<void> {
  await dataSource.query(
    `DELETE FROM "llm_conversations"
     WHERE "provider_id" IN (
       SELECT id FROM "llm_providers"
       WHERE "organization_id" = $1 AND "provider_type" = $2
     )`,
    [organizationId, providerType],
  );
  await dataSource.query(
    `DELETE FROM "llm_providers"
     WHERE "organization_id" = $1 AND "provider_type" = $2`,
    [organizationId, providerType],
  );
}

/** Insert a batch of LLM provider rows */
export async function insertProviders(
  dataSource: DataSource,
  ctx: LLMOrgContext,
  providers: LLMProviderData[],
): Promise<number> {
  let inserted = 0;
  for (const provider of providers) {
    const encryptedKey = encryptApiKey(
      provider.api_key_placeholder,
      ctx.encryptionKey,
    );
    const hint =
      provider.api_key_placeholder.substring(0, 5) +
      "..." +
      provider.api_key_placeholder.slice(-4);

    // Enforce the platform enabled-whitelist centrally (identical for every org):
    // only whitelisted models are active, exactly one default. This overrides the
    // per-seed is_active/is_default so a reseed always yields the same enabled set.
    const isActive = ENABLED_MODEL_IDS.has(provider.model_id);
    const isDefault = provider.model_id === DEFAULT_ENABLED_MODEL_ID;

    await dataSource.query(
      `INSERT INTO "llm_providers"
        (id, organization_id, name, provider_type, encrypted_api_key, api_key_hint,
         base_url, model_id, model_config, is_default, is_active, usage_count, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11,$12,$13)
       ON CONFLICT DO NOTHING`,
      [
        randomUUID(),
        ctx.organizationId,
        provider.name,
        provider.provider_type,
        encryptedKey,
        hint,
        provider.base_url,
        provider.model_id,
        provider.model_config,
        isDefault,
        isActive,
        0,
        ctx.superAdminId,
      ],
    );
    inserted++;
  }
  return inserted;
}
