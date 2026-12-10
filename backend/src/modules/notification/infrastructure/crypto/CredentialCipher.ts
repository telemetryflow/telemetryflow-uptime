import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import * as crypto from "crypto";

export interface CipherEnvelope {
  v: 1;
  iv: string;
  tag: string;
  data: string;
}

/**
 * AES-256-GCM cipher for notification-channel credentials + webhook secrets. Plaintext channel
 * usernames/passwords/tokens are NEVER stored on the entity or logged; only the
 * opaque {iv,tag,data} envelope is persisted (the aggregate's `credentialRef`).
 *
 * The key is derived (scrypt) from a DEDICATED `NOTIFICATION_ENCRYPTION_KEY` so no key
 * material is hardcoded. It deliberately does NOT fall back to `JWT_SECRET` /
 * `APP_SECRET`: reusing the auth-token secret for credential encryption would
 * make a JWT secret leak also compromise every stored channel credential, and would
 * silently break decryption whenever `JWT_SECRET` is rotated. A missing key fails
 * startup rather than quietly reusing another secret.
 */
@Injectable()
export class CredentialCipher {
  private readonly logger = new Logger(CredentialCipher.name);
  private readonly key: Buffer;

  constructor(private readonly config: ConfigService) {
    const secret = this.config.get<string>("NOTIFICATION_ENCRYPTION_KEY");
    if (!secret) {
      throw new Error(
        "Notification credential encryption requires a dedicated NOTIFICATION_ENCRYPTION_KEY to be configured (fallback to JWT_SECRET/APP_SECRET is intentionally disabled)",
      );
    }
    // Static app-scoped salt: rotating credentials is done by re-encrypting, not
    // by per-record salts (the envelope carries a per-record IV already).
    this.key = crypto.scryptSync(secret, "tfo-notification-credential-v1", 32);
  }

  /** Encrypt an arbitrary JSON-serialisable credential object into an envelope. */
  encrypt(plaintextObject: unknown): CipherEnvelope {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv("aes-256-gcm", this.key, iv);
    const json = JSON.stringify(plaintextObject);
    const enc = Buffer.concat([cipher.update(json, "utf8"), cipher.final()]);
    const tag = cipher.getAuthTag();
    return {
      v: 1,
      iv: iv.toString("base64"),
      tag: tag.toString("base64"),
      data: enc.toString("base64"),
    };
  }

  /** Decrypt an envelope back to the typed credential object. Throws on tamper. */
  decrypt<T = Record<string, string>>(envelope: CipherEnvelope | Record<string, unknown>): T {
    const env = envelope as CipherEnvelope;
    if (!env || !env.iv || !env.tag || !env.data) {
      throw new Error("Invalid credential envelope");
    }
    const decipher = crypto.createDecipheriv(
      "aes-256-gcm",
      this.key,
      Buffer.from(env.iv, "base64"),
    );
    decipher.setAuthTag(Buffer.from(env.tag, "base64"));
    const dec = Buffer.concat([
      decipher.update(Buffer.from(env.data, "base64")),
      decipher.final(),
    ]);
    return JSON.parse(dec.toString("utf8")) as T;
  }

  /** Encrypt a single secret string (webhook shared secret). */
  encryptString(secret: string): CipherEnvelope {
    return this.encrypt({ s: secret });
  }

  /** Decrypt a single secret string envelope. */
  decryptString(envelope: CipherEnvelope | Record<string, unknown>): string {
    return this.decrypt<{ s: string }>(envelope).s;
  }
}
