/**
 * API Keys Migration: Re-hash default API-key secrets (bare SHA-256 → keyed HMAC)
 * Timestamp: 1708000000004 (API Keys module range)
 *
 * The default API keys were seeded with a BARE `sha256(secret)` stored in
 * `api_key_secret`, but the ingestion guard (and UI-created keys) look them up
 * with `ApiKey.hashSecret()` = keyed HMAC-SHA256(server-secret, secret). The two
 * never match, so every agent/collector push failed with 401 `key_not_found`,
 * which silently stopped ALL telemetry ingestion (traces, metrics, logs).
 *
 * This migration corrects already-deployed rows: for each known default key it
 * recomputes the correct HMAC from the known raw secret and the runtime pepper
 * and rewrites `api_key_secret` where it currently holds the legacy bare hash.
 * Deploy-safe (runs on migrate, no dependency on `db:seed`), needs no org/user
 * (pure UPDATE of existing rows), and idempotent (re-running is a no-op once the
 * bare hash is gone). Fresh installs get the correct hash from the fixed seed.
 */

import { QueryRunner } from "typeorm";
import * as crypto from "crypto";
import { BaseMigration } from "../../../../../database/shared/BaseMigration";
import { ApiKey } from "../../../domain/aggregates/ApiKey";
import { getDefaultApiKeys } from "../seeds/defaultApiKeys";

/** The legacy (pre-HMAC) storage scheme the default seed used. */
function legacyBareHash(rawSecret: string): string {
  return crypto.createHash("sha256").update(rawSecret).digest("hex");
}

export class RehashDefaultApiKeySecrets1708000000004 extends BaseMigration {
  name = "RehashDefaultApiKeySecrets1708000000004";
  moduleName = "api-keys";

  async up(queryRunner: QueryRunner): Promise<void> {
    this.log("Re-hashing default API-key secrets (bare SHA-256 → keyed HMAC)...");

    let fixed = 0;
    for (const key of getDefaultApiKeys()) {
      const oldHash = legacyBareHash(key.api_key_secret_raw);
      const newHash = ApiKey.hashSecret(key.api_key_secret_raw);

      // If the pepper resolution makes the two identical (shouldn't happen for
      // HMAC vs bare), skip to avoid a pointless write.
      if (oldHash === newHash) continue;

      const rows: Array<{ id: string }> = await queryRunner.query(
        `UPDATE api_keys
            SET api_key_secret = $1, updated_at = NOW()
          WHERE api_key_id = $2 AND api_key_secret = $3
        RETURNING id`,
        [newHash, key.api_key_id, oldHash],
      );
      const count = Array.isArray(rows) ? rows.length : 0;
      if (count > 0) {
        fixed += count;
        this.log(`Re-hashed API key secret: ${key.name} (${count} row).`);
      }
    }

    this.log(`Default API-key secret re-hash complete: ${fixed} row(s) corrected.`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    // Reverse: restore the legacy bare-SHA-256 hash for rows currently holding
    // the HMAC (best-effort; only affects the known default keys).
    let reverted = 0;
    for (const key of getDefaultApiKeys()) {
      const oldHash = legacyBareHash(key.api_key_secret_raw);
      const newHash = ApiKey.hashSecret(key.api_key_secret_raw);
      if (oldHash === newHash) continue;

      const rows: Array<{ id: string }> = await queryRunner.query(
        `UPDATE api_keys
            SET api_key_secret = $1, updated_at = NOW()
          WHERE api_key_id = $2 AND api_key_secret = $3
        RETURNING id`,
        [oldHash, key.api_key_id, newHash],
      );
      reverted += Array.isArray(rows) ? rows.length : 0;
    }
    this.log(`Reverted ${reverted} API-key secret(s) to the legacy hash.`);
  }
}
