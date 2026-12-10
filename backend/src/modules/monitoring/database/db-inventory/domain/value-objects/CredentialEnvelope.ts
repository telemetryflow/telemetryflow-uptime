import * as crypto from 'crypto';

export class CredentialEnvelope {
  constructor(private readonly encrypted: string) {}

  static encrypt(plaintext: string, key: Buffer): CredentialEnvelope {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    const ciphertext = Buffer.concat([
      cipher.update(plaintext, 'utf8'),
      cipher.final(),
    ]);
    const authTag = cipher.getAuthTag();
    const result = `${iv.toString('base64')}:${authTag.toString('base64')}:${ciphertext.toString('base64')}`;
    return new CredentialEnvelope(result);
  }

  decrypt(key: Buffer): string {
    const [ivB64, authTagB64, ciphertextB64] = this.encrypted.split(':');
    const iv = Buffer.from(ivB64, 'base64');
    const authTag = Buffer.from(authTagB64, 'base64');
    const ciphertext = Buffer.from(ciphertextB64, 'base64');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(authTag);
    return decipher.update(ciphertext) + decipher.final('utf8');
  }

  mask(): string {
    return '***';
  }

  getValue(): string {
    return this.encrypted;
  }
}
