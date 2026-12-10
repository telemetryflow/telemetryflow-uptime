import { Injectable } from '@nestjs/common';
import { CredentialEncryptionService } from '../../../db-inventory/application/services/CredentialEncryption.service';

/**
 * EncryptionAdapter
 *
 * Wraps the platform's CredentialEncryptionService for use in the
 * PostgreSQL db-monitoring module. Provides encrypt/decrypt/mask
 * for database connection passwords stored in connectionConfig JSONB.
 */
@Injectable()
export class EncryptionAdapter {
  constructor(private readonly encryption: CredentialEncryptionService) {}

  /**
   * Encrypt a plaintext password for storage.
   */
  encrypt(plaintext: string): string {
    return this.encryption.encrypt(plaintext);
  }

  /**
   * Decrypt a stored encrypted password.
   */
  decrypt(encrypted: string): string {
    return this.encryption.decrypt(encrypted);
  }

  /**
   * Return a masked representation for safe logging/API responses.
   */
  mask(): string {
    return this.encryption.mask();
  }
}
