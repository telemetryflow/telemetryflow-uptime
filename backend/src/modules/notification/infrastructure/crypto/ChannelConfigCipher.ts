import { Injectable } from "@nestjs/common";
import {
  CredentialCipher,
  CipherEnvelope,
} from "@/modules/irm/infrastructure/crypto/CredentialCipher";

/**
 * Encrypts the sensitive sub-fields of a notification channel's `config` JSONB
 * at rest, reusing the shared {@link CredentialCipher} (AES-256-GCM, keyed from
 * the same app-scoped `ITSM_ENCRYPTION_KEY`/`APP_SECRET`/`JWT_SECRET` env — no
 * second key scheme is introduced).
 *
 * Only secret sub-fields are encrypted (webhookUrl — which embeds Slack/Teams
 * tokens — integrationKey, and any token/apiKey/password/secret-like key), so
 * non-secret config (recipients, `to`, channel metadata) stays queryable and
 * readable. Each encrypted value is stored as an opaque {v,iv,tag,data}
 * envelope object in place of the plaintext string.
 *
 * Backward compatibility: existing rows hold plaintext strings. `decryptConfig`
 * only decrypts values that are recognisable cipher envelopes and passes any
 * other value through unchanged, so pre-encryption channels keep working with
 * no data migration. Re-saving such a channel transparently encrypts it.
 */
@Injectable()
export class ChannelConfigCipher {
  /** Explicit secret keys used by the notification dispatch path. */
  private static readonly EXPLICIT_SECRET_KEYS = new Set<string>([
    "webhookurl",
    "integrationkey",
  ]);

  /** Substring patterns that mark a config key as secret (case-insensitive). */
  private static readonly SECRET_KEY_PATTERN =
    /(token|apikey|api_key|secret|password|passwd|routingkey|routing_key|signingsecret|authtoken|credential|privatekey)/i;

  constructor(private readonly cipher: CredentialCipher) {}

  /** Encrypt secret sub-fields of a config object before persistence. */
  encryptConfig(
    config: Record<string, unknown> | null | undefined,
  ): Record<string, unknown> {
    if (!config || typeof config !== "object") {
      return {};
    }

    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(config)) {
      if (
        this.isSensitiveKey(key) &&
        typeof value === "string" &&
        value.length > 0
      ) {
        result[key] = this.cipher.encryptString(value);
      } else {
        result[key] = value;
      }
    }
    return result;
  }

  /** Decrypt any encrypted sub-fields of a config object after reading. */
  decryptConfig(
    config: Record<string, unknown> | null | undefined,
  ): Record<string, unknown> {
    if (!config || typeof config !== "object") {
      return {};
    }

    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(config)) {
      if (this.isCipherEnvelope(value)) {
        result[key] = this.cipher.decryptString(value);
      } else {
        // Already-plaintext (legacy) or non-secret value — pass through.
        result[key] = value;
      }
    }
    return result;
  }

  private isSensitiveKey(key: string): boolean {
    const normalized = key.toLowerCase();
    return (
      ChannelConfigCipher.EXPLICIT_SECRET_KEYS.has(normalized) ||
      ChannelConfigCipher.SECRET_KEY_PATTERN.test(key)
    );
  }

  private isCipherEnvelope(value: unknown): value is CipherEnvelope {
    if (!value || typeof value !== "object") {
      return false;
    }
    const env = value as Record<string, unknown>;
    return (
      env.v === 1 &&
      typeof env.iv === "string" &&
      typeof env.tag === "string" &&
      typeof env.data === "string"
    );
  }
}
