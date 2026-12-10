import { Injectable } from "@nestjs/common";
import * as crypto from "crypto";

@Injectable()
export class CredentialEncryptionService {
  private get key(): Buffer {
    const raw = process.env.DB_MONITORING_ENCRYPTION_KEY ?? "";
    const buf = Buffer.from(raw, "utf8");
    if (buf.length !== 32) {
      throw new Error("DB_MONITORING_ENCRYPTION_KEY must be exactly 32 bytes");
    }
    return buf;
  }

  encrypt(plaintext: string): string {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv("aes-256-gcm", this.key, iv);
    const ciphertext = Buffer.concat([
      cipher.update(plaintext, "utf8"),
      cipher.final(),
    ]);
    const authTag = cipher.getAuthTag();
    return `${iv.toString("base64")}:${authTag.toString("base64")}:${ciphertext.toString("base64")}`;
  }

  decrypt(encrypted: string): string {
    const [ivB64, authTagB64, ciphertextB64] = encrypted.split(":");
    const iv = Buffer.from(ivB64, "base64");
    const authTag = Buffer.from(authTagB64, "base64");
    const ciphertext = Buffer.from(ciphertextB64, "base64");
    const decipher = crypto.createDecipheriv("aes-256-gcm", this.key, iv);
    decipher.setAuthTag(authTag);
    return decipher.update(ciphertext) + decipher.final("utf8");
  }

  mask(): string {
    return "***";
  }
}
