import { CredentialEncryptionService } from '../db-aws-rds-postgresql/infrastructure/encryption/credential-encryption.service';

describe('CredentialEncryptionService', () => {
  let service: CredentialEncryptionService;

  beforeEach(() => {
    service = new CredentialEncryptionService();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ---------------------------------------------------------------------------
  // encrypt / decrypt round-trip
  // ---------------------------------------------------------------------------

  describe('encrypt() / decrypt()', () => {
    it('should encrypt and decrypt a string correctly', () => {
      const plaintext = 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY';

      const encrypted = service.encrypt(plaintext);
      const decrypted = service.decrypt(encrypted);

      expect(decrypted).toBe(plaintext);
    });

    it('should produce different ciphertext each time (random IV)', () => {
      const plaintext = 'my-secret-key';

      const encrypted1 = service.encrypt(plaintext);
      const encrypted2 = service.encrypt(plaintext);

      expect(encrypted1).not.toBe(encrypted2);
    });

    it('should handle empty strings', () => {
      const plaintext = '';

      const encrypted = service.encrypt(plaintext);
      const decrypted = service.decrypt(encrypted);

      expect(decrypted).toBe(plaintext);
    });

    it('should handle special characters', () => {
      const plaintext = 'p@$$w0rd!#%^&*()_+-=[]{}|;:,.<>?/~`"\'\\';

      const encrypted = service.encrypt(plaintext);
      const decrypted = service.decrypt(encrypted);

      expect(decrypted).toBe(plaintext);
    });

    it('should handle unicode characters', () => {
      const plaintext = 'secret-密钥-ключ-キー';

      const encrypted = service.encrypt(plaintext);
      const decrypted = service.decrypt(encrypted);

      expect(decrypted).toBe(plaintext);
    });

    it('should handle very long strings', () => {
      const plaintext = 'a'.repeat(10000);

      const encrypted = service.encrypt(plaintext);
      const decrypted = service.decrypt(encrypted);

      expect(decrypted).toBe(plaintext);
    });
  });

  // ---------------------------------------------------------------------------
  // encrypt format
  // ---------------------------------------------------------------------------

  describe('encrypt() format', () => {
    it('should return colon-separated format (iv:authTag:encrypted)', () => {
      const encrypted = service.encrypt('test');

      const parts = encrypted.split(':');
      expect(parts).toHaveLength(3);
    });

    it('should produce base64-encoded components', () => {
      const encrypted = service.encrypt('test');

      const parts = encrypted.split(':');
      for (const part of parts) {
        // Base64 pattern check
        expect(part).toMatch(/^[A-Za-z0-9+/]+=*$/);
      }
    });
  });

  // ---------------------------------------------------------------------------
  // decrypt validation
  // ---------------------------------------------------------------------------

  describe('decrypt() validation', () => {
    it('should throw on malformed ciphertext', () => {
      expect(() => service.decrypt('not-valid-ciphertext')).toThrow();
    });

    it('should throw on tampered ciphertext', () => {
      const encrypted = service.encrypt('test-longer-plaintext-for-more-ciphertext-bytes');
      const parts = encrypted.split(':');

      const tamperedEncrypted = Buffer.from(parts[2], 'base64');
      tamperedEncrypted[0] ^= 0xff;
      const tampered = `${parts[0]}:${parts[1]}:${tamperedEncrypted.toString('base64')}`;

      expect(() => service.decrypt(tampered)).toThrow();
    });

    it('should throw on wrong auth tag', () => {
      const encrypted = service.encrypt('test');
      const parts = encrypted.split(':');

      // Replace auth tag with random bytes
      const tampered = `${parts[0]}:AAAAAAAAAAAAAAAAAAAAAA==:${parts[2]}`;

      expect(() => service.decrypt(tampered)).toThrow();
    });
  });
});
