import * as crypto from 'crypto';
import { DomainError } from "@/shared/errors";

/**
 * PublicKey — the per-app RUM ingestion public identifier (`tfo_rum_pk_…`).
 *
 * The browser is UNTRUSTED: this key is safe to ship in a client bundle by design.
 * It is NOT a secret — the real security boundary is the server-side origin allowlist
 * (enforced at the ingestion edge, Wave 3). No secret API-key material ever lives here.
 *
 * Pure domain (no framework imports).
 */
export class PublicKey {
  static readonly PREFIX = 'tfo_rum_pk_';
  private static readonly RANDOM_BYTES = 16; // → 32 hex chars

  private constructor(private readonly value: string) {
    if (!value || !value.startsWith(PublicKey.PREFIX)) {
      throw new DomainError(`PublicKey must start with "${PublicKey.PREFIX}"`, "PUBLICKEY_MUST_START_WITH");
    }
    const suffix = value.slice(PublicKey.PREFIX.length);
    if (suffix.length < 8) {
      throw new DomainError('PublicKey suffix is too short', "PUBLICKEY_SUFFIX_IS_TOO_SHORT");
    }
  }

  /** Generate a fresh public key: tfo_rum_pk_ + 32 hex chars. */
  static generate(): PublicKey {
    const suffix = crypto.randomBytes(PublicKey.RANDOM_BYTES).toString('hex');
    return new PublicKey(`${PublicKey.PREFIX}${suffix}`);
  }

  static fromString(value: string): PublicKey {
    return new PublicKey(value);
  }

  getValue(): string {
    return this.value;
  }

  equals(other: PublicKey): boolean {
    return this.value === other.value;
  }

  toString(): string {
    return this.value;
  }
}
