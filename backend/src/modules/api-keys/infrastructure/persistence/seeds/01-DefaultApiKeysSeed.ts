/**
 * API Keys Seed: Default platform API keys
 * Order: 01 (depends on organizations, default users)
 *
 * Seeds 3 API keys per organization (6 total):
 *
 * TELEMETRIDATA:
 *   1. System/Platform Key (is_system=true, cannot be deleted)
 *      Uses TELEMETRYFLOW_API_KEY_ID / TELEMETRYFLOW_API_KEY_SECRET / ENCRYPTION_KEY from .env
 *   2. Production Key
 *   3. Staging Key
 *
 * TELEMETRYFLOW:
 *   4. System/Platform Key (is_system=true, cannot be deleted)
 *   5. Production Key
 *   6. Staging Key
 *
 * Each key has 3 components:
 *   - api_key_id     (tfk_ prefix)  — TELEMETRYFLOW_API_KEY_ID
 *   - api_key_secret (SHA256 hash)  — TELEMETRYFLOW_API_KEY_SECRET
 *   - encrypt_key    (encrypted)    — ENCRYPTION_KEY
 */

import { DataSource } from "typeorm";
import { randomUUID } from "crypto";
import { BaseSeed } from "../../../../../database/shared/BaseSeed";
import { ApiKey } from "../../../domain/aggregates/ApiKey";
import {
  encryptWithPlatformKey,
  getDefaultApiKeys,
} from "./defaultApiKeys";

export class DefaultApiKeysSeed extends BaseSeed {
  name = "DefaultApiKeysSeed";
  moduleName = "api-keys";
  order = 1;
  dependencies = ["DefaultUsersSeed", "OrganizationsSeed"];

  async run(dataSource: DataSource): Promise<void> {
    this.log("Seeding default API keys...");

    // Get both organizations
    const devOpsCorner = await this.findRecord<{ organization_id: string }>(
      dataSource,
      "organizations",
      { code: "TELEMETRIDATA" },
    );

    if (!devOpsCorner) {
      this.logError("TelemetriData organization not found. Run OrganizationsSeed first.");
      return;
    }

    // There is ONE platform org (TELEMETRIDATA). A separate 'TELEMETRYFLOW' org
    // no longer exists in SEED_ORGANIZATIONS, so keys coded 'TELEMETRYFLOW' bind
    // to the primary org. Falling back here (instead of bailing) is what lets the
    // agent's default API key actually get created — without it the whole seed
    // returned early and the agent got 401 Invalid API key on every heartbeat.
    const telemetryFlow =
      (await this.findRecord<{ organization_id: string }>(
        dataSource,
        "organizations",
        { code: "TELEMETRYFLOW" },
      )) ?? devOpsCorner;

    // Get super admin user as creator
    const superAdmin = await this.findRecord<{ id: string }>(
      dataSource,
      "users",
      { email: "superadmin.telemetryflow@telemetryflow.id" },
    );

    if (!superAdmin) {
      this.logError("Super admin user not found. Run DefaultUsersSeed first.");
      return;
    }

    // Platform ENCRYPTION_KEY for encrypting per-key encrypt_key values.
    // SECURITY: never fall back to a hardcoded key — a committed encryption key
    // lets anyone decrypt every per-key encrypt_key in the DB. Require the env
    // var; only allow a deterministic DEV fallback when explicitly not in prod.
    const isProd = (process.env.NODE_ENV || "").toLowerCase() === "production";
    const platformEncryptionKey = process.env.ENCRYPTION_KEY;
    if (!platformEncryptionKey) {
      if (isProd) {
        throw new Error(
          "Security: ENCRYPTION_KEY is required to seed API keys in production. Refusing to seed.",
        );
      }
      throw new Error(
        "Security: ENCRYPTION_KEY env var is required to seed API keys. Set it (a 32-byte hex/random string) before running this seed.",
      );
    }

    // ─────────────────────────────────────────────────────────────────────
    // Define all API keys
    // ─────────────────────────────────────────────────────────────────────

    // All default API-key definitions (shared with the rehash migration).
    const keys = getDefaultApiKeys();

    // ─────────────────────────────────────────────────────────────────────
    // Seed each key
    // ─────────────────────────────────────────────────────────────────────

    const orgMap: Record<string, string> = {
      TELEMETRIDATA: devOpsCorner.organization_id,
      TELEMETRYFLOW: telemetryFlow.organization_id,
    };

    let inserted = 0;
    for (const key of keys) {
      const organizationId = orgMap[key.organization_code];
      if (!organizationId) {
        this.logError(`Organization ${key.organization_code} not found, skipping: ${key.name}`);
        continue;
      }

      // Keyed HMAC-SHA256 hash — MUST match the ingestion guard's lookup
      // (ApiKey.hashSecret). A bare sha256 here never matches → key_not_found.
      const apiKeySecret = ApiKey.hashSecret(key.api_key_secret_raw);
      const keyHint = key.api_key_secret_raw.slice(-4);

      // Encrypt the per-key encryption key with platform ENCRYPTION_KEY
      const encryptedEncryptKey = encryptWithPlatformKey(
        key.encrypt_key_raw,
        platformEncryptionKey,
      );

      // Idempotency keyed on the stable api_key_id (NOT the hash) so an existing
      // row whose secret was stored under the old bare-sha256 scheme is found and
      // corrected, instead of inserting a duplicate.
      const wasInserted = await this.insertIfNotExists(
        dataSource,
        "api_keys",
        {
          id: randomUUID(),
          organization_id: organizationId,
          workspace_id: null,
          name: key.name,
          description: key.description,
          key_type: key.key_type,
          api_key_id: key.api_key_id,
          key_prefix: "tfs_",
          api_key_secret: apiKeySecret,
          key_hint: keyHint,
          encrypt_key: encryptedEncryptKey,
          is_system: key.is_system,
          permissions: JSON.stringify(key.permissions),
          scopes: JSON.stringify(key.scopes),
          rate_limit: null,
          is_active: true,
          expires_at: null,
          last_used_at: null,
          last_used_ip: null,
          usage_count: 0,
          created_by: superAdmin.id,
          revoked_at: null,
          revoked_by: null,
          revocation_reason: null,
          rotated_at: null,
          rotated_by: null,
          rotation_count: 0,
          metadata: JSON.stringify({
            organization_code: key.organization_code,
            environment: key.environment,
            purpose: key.is_system
              ? "tfo-agent and tfo-collector native authentication"
              : `${key.environment} environment API access`,
          }),
        },
        "api_key_id",
      );

      if (wasInserted) {
        this.logSuccess(`Created API key: ${key.name}`);
        inserted++;
      } else {
        // Idempotent refresh keyed on api_key_id: re-write api_key_secret with the
        // correct HMAC (fixes rows stored under the old bare-sha256 scheme) plus
        // permissions/scopes/hint/encrypt_key.
        await dataSource.query(
          `UPDATE api_keys SET api_key_secret = $1, key_hint = $2, encrypt_key = $3,
             permissions = $4, scopes = $5, is_active = true, updated_at = NOW()
           WHERE api_key_id = $6`,
          [
            apiKeySecret,
            keyHint,
            encryptedEncryptKey,
            JSON.stringify(key.permissions),
            JSON.stringify(key.scopes),
            key.api_key_id,
          ],
        );
        this.logSkip(`API key exists (secret re-hashed + refreshed): ${key.name}`);
      }
    }

    this.log(
      `API keys seeded: ${inserted} created, ${keys.length - inserted} skipped`,
    );
  }
}