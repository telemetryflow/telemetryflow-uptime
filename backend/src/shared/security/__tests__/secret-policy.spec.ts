import { PasswordEncryptionService } from "@/modules/monitoring/database/db-mysql/application/services/PasswordEncryption.service";
import { AtlasEncryptionService } from "@/modules/monitoring/database/db-mongodb-atlas/infrastructure/encryption/AtlasEncryptionService";
import { CredentialEncryptionService as RdsMysqlCipher } from "@/modules/monitoring/database/db-aws-rds-mysql/infrastructure/encryption/credential-encryption.service";
import { CredentialEncryptionService as RdsPostgresCipher } from "@/modules/monitoring/database/db-aws-rds-postgresql/infrastructure/encryption/credential-encryption.service";

import { assertProductionSecrets } from "../secret-policy";

const STRONG = "k3Qv9tZx1LmN8sWp2YbR6cHd4JfA7eUg0iOoTqXz";

describe("production secret policy", () => {
  const original = { ...process.env };

  afterEach(() => {
    process.env = { ...original };
  });

  it.each([
    "CHANGE-ME-generate-a-random-value-here",
    "default-dev-key-change-in-production-32b",
    "<CHANGE_ME>",
    "REPLACE_ME",
    "replace-me-with-a-real-32-byte-secret",
  ])("refuses to start on the placeholder %s", (value) => {
    expect(() =>
      assertProductionSecrets({ NODE_ENV: "production", JWT_SECRET: value }),
    ).toThrow(/JWT_SECRET/);
  });

  it("never echoes the value and accepts a real secret", () => {
    expect(() =>
      assertProductionSecrets({
        NODE_ENV: "production",
        ENCRYPTION_KEY: "changeme-hunter2",
      }),
    ).toThrow(/^(?!.*hunter2).*$/);
    expect(() =>
      assertProductionSecrets({ NODE_ENV: "production", JWT_SECRET: STRONG }),
    ).not.toThrow();
  });

  it("leaves development alone", () => {
    expect(() =>
      assertProductionSecrets({
        NODE_ENV: "development",
        JWT_SECRET: "CHANGE-ME",
      }),
    ).not.toThrow();
  });

  const ciphers = [
    PasswordEncryptionService,
    AtlasEncryptionService,
    RdsMysqlCipher,
    RdsPostgresCipher,
  ];

  it.each(ciphers)("%p has no built-in key in production", (Cipher) => {
    process.env.NODE_ENV = "production";
    delete process.env.ENCRYPTION_KEY;
    delete process.env.ATLAS_ENCRYPTION_KEY;
    delete process.env.DB_MONITORING_ENCRYPTION_KEY;

    // Boot must still succeed; only the encryption itself is refused.
    const cipher = new Cipher();

    expect(() => cipher.encrypt("password")).toThrow(/production/);
  });

  it.each(ciphers)("%p still round-trips in development", (Cipher) => {
    process.env.NODE_ENV = "development";
    delete process.env.ENCRYPTION_KEY;
    delete process.env.ATLAS_ENCRYPTION_KEY;
    delete process.env.DB_MONITORING_ENCRYPTION_KEY;
    const cipher = new Cipher();

    expect(cipher.decrypt(cipher.encrypt("password"))).toBe("password");
  });
});
