import { Injectable } from "@nestjs/common";
import * as crypto from "crypto";
import { secretOrDevDefault } from "@/shared/security/secret-policy";

@Injectable()
export class AtlasEncryptionService {
  private readonly algorithm = "aes-256-gcm";
  private derivedKey?: Buffer;

  /** Derived on first use so a missing key fails that feature, not the boot. */
  private get key(): Buffer {
    this.derivedKey ??= crypto
      .createHash("sha256")
      .update(
        secretOrDevDefault(
          "ATLAS_ENCRYPTION_KEY or ENCRYPTION_KEY",
          process.env.ATLAS_ENCRYPTION_KEY || process.env.ENCRYPTION_KEY,
          "telemetryflow-atlas-default-encryption-key-change-me",
        ),
      )
      .digest();
    return this.derivedKey;
  }

  encrypt(plaintext: string): string {
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv(this.algorithm, this.key, iv);
    let encrypted = cipher.update(plaintext, "utf8", "base64");
    encrypted += cipher.final("base64");
    const authTag = cipher.getAuthTag();
    return `${iv.toString("base64")}:${authTag.toString("base64")}:${encrypted}`;
  }

  decrypt(ciphertext: string): string {
    const [ivB64, authTagB64, encrypted] = ciphertext.split(":");
    const iv = Buffer.from(ivB64, "base64");
    const authTag = Buffer.from(authTagB64, "base64");
    const decipher = crypto.createDecipheriv(this.algorithm, this.key, iv);
    decipher.setAuthTag(authTag);
    let decrypted = decipher.update(encrypted, "base64", "utf8");
    decrypted += decipher.final("utf8");
    return decrypted;
  }
}
