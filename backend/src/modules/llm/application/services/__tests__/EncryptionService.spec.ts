import { LLMEncryptionService } from "../EncryptionService";
import { ConfigService } from "@nestjs/config";

const VALID_KEY_32 = "abcdefghijklmnopqrstuvwxyz123456"; // exactly 32 chars

function makeConfigService(key: string | undefined): ConfigService {
  return {
    get: jest.fn((k: string) => (k === "LLM_ENCRYPTION_KEY" ? key : undefined)),
  } as unknown as ConfigService;
}

describe("LLMEncryptionService", () => {
  describe("constructor", () => {
    it("should initialise successfully with a 32+ char key", () => {
      expect(
        () => new LLMEncryptionService(makeConfigService(VALID_KEY_32)),
      ).not.toThrow();
    });

    it("should throw when LLM_ENCRYPTION_KEY is missing", () => {
      expect(
        () => new LLMEncryptionService(makeConfigService(undefined)),
      ).toThrow("LLM_ENCRYPTION_KEY must be at least 32 characters");
    });

    it("should throw when LLM_ENCRYPTION_KEY is shorter than 32 characters", () => {
      expect(
        () => new LLMEncryptionService(makeConfigService("short-key")),
      ).toThrow("LLM_ENCRYPTION_KEY must be at least 32 characters");
    });

    it("should accept a key longer than 32 characters", () => {
      const longKey = "a".repeat(64);
      expect(
        () => new LLMEncryptionService(makeConfigService(longKey)),
      ).not.toThrow();
    });
  });

  describe("encrypt / decrypt roundtrip", () => {
    let service: LLMEncryptionService;

    beforeEach(() => {
      service = new LLMEncryptionService(makeConfigService(VALID_KEY_32));
    });

    it("should return a base64 string different from the plaintext", () => {
      const plaintext = "sk-test-api-key-12345";

      const ciphertext = service.encrypt(plaintext);

      expect(typeof ciphertext).toBe("string");
      expect(ciphertext).not.toBe(plaintext);
    });

    it("should decrypt back to the original plaintext", () => {
      const plaintext = "sk-real-key-super-secret-999";

      const ciphertext = service.encrypt(plaintext);
      const decrypted = service.decrypt(ciphertext);

      expect(decrypted).toBe(plaintext);
    });

    it("should produce different ciphertexts on each encrypt call (random IV)", () => {
      const plaintext = "same-input";

      const c1 = service.encrypt(plaintext);
      const c2 = service.encrypt(plaintext);

      expect(c1).not.toBe(c2);
    });

    it("should throw when decrypting a tampered ciphertext", () => {
      const ciphertext = service.encrypt("original-key");
      const tampered = ciphertext.slice(0, -4) + "XXXX";

      expect(() => service.decrypt(tampered)).toThrow();
    });

    it("should throw when ciphertext is too short to be valid", () => {
      expect(() => service.decrypt("aGVsbG8=")).toThrow(
        "Invalid ciphertext: too short",
      );
    });
  });

  describe("generateKeyHint", () => {
    let service: LLMEncryptionService;

    beforeEach(() => {
      service = new LLMEncryptionService(makeConfigService(VALID_KEY_32));
    });

    it("should return prefix...suffix for a long API key", () => {
      const raw = "sk-abcde1234567890xyz";
      const hint = service.generateKeyHint(raw);

      expect(hint).toBe("sk-ab...0xyz");
    });

    it("should return *** for keys of 10 or fewer characters", () => {
      expect(service.generateKeyHint("short")).toBe("***");
      expect(service.generateKeyHint("exactly10c")).toBe("***");
    });

    it("should return *** for empty string", () => {
      expect(service.generateKeyHint("")).toBe("***");
    });
  });

  describe("isValidEncryptedFormat", () => {
    let service: LLMEncryptionService;

    beforeEach(() => {
      service = new LLMEncryptionService(makeConfigService(VALID_KEY_32));
    });

    it("should return true for a legitimately encrypted value", () => {
      const ciphertext = service.encrypt("any-api-key");

      expect(service.isValidEncryptedFormat(ciphertext)).toBe(true);
    });

    it("should return false for a base64 string that is too short", () => {
      // IV (16) + AuthTag (16) + at least 1 byte = 33 minimum
      // 20 bytes base64 is too short
      const tooShort = Buffer.alloc(20).toString("base64");

      expect(service.isValidEncryptedFormat(tooShort)).toBe(false);
    });

    it("should return false for a non-base64 garbage string", () => {
      expect(service.isValidEncryptedFormat("not-valid-!@#$%")).toBe(false);
    });
  });
});
