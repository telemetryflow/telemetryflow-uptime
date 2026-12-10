import { EncryptedApiKey } from "../EncryptedApiKey";

describe("EncryptedApiKey", () => {
  describe("create", () => {
    it("should create with valid encrypted value and hint", () => {
      // Arrange / Act
      const key = EncryptedApiKey.create("enc-base64-payload", "sk-1...xyz9");

      // Assert
      expect(key.getValue()).toBe("enc-base64-payload");
      expect(key.getHint()).toBe("sk-1...xyz9");
    });

    it("should throw when encrypted value is empty", () => {
      expect(() => EncryptedApiKey.create("", "sk-1...xyz9")).toThrow(
        "Encrypted API key value cannot be empty",
      );
    });

    it("should throw when encrypted value is only whitespace", () => {
      expect(() => EncryptedApiKey.create("   ", "sk-1...xyz9")).toThrow(
        "Encrypted API key value cannot be empty",
      );
    });

    it("should throw when hint is empty", () => {
      expect(() => EncryptedApiKey.create("enc-payload", "")).toThrow(
        "API key hint cannot be empty",
      );
    });

    it("should throw when hint is only whitespace", () => {
      expect(() => EncryptedApiKey.create("enc-payload", "   ")).toThrow(
        "API key hint cannot be empty",
      );
    });
  });

  describe("generateHint", () => {
    it("should return prefix...suffix for a long key", () => {
      // Arrange - key longer than 10 chars
      const raw = "sk-abcde1234567890xyz";

      // Act
      const hint = EncryptedApiKey.generateHint(raw);

      // Assert — prefix is first 5 chars, suffix is last 4
      expect(hint).toBe("sk-ab...0xyz");
    });

    it("should return *** for keys of 10 or fewer characters", () => {
      expect(EncryptedApiKey.generateHint("short")).toBe("***");
      expect(EncryptedApiKey.generateHint("exactly10c")).toBe("***");
    });

    it("should handle keys of exactly 11 characters", () => {
      // exactly 11: prefix = 5, suffix = 4, separating 2 chars
      const raw = "12345678901"; // 11 chars
      const hint = EncryptedApiKey.generateHint(raw);

      expect(hint).toBe("12345...8901");
    });
  });

  describe("getValue / getHint", () => {
    it("should expose the encrypted payload via getValue", () => {
      const key = EncryptedApiKey.create("cipher-text", "hint-here");
      expect(key.getValue()).toBe("cipher-text");
    });

    it("should expose the hint via getHint", () => {
      const key = EncryptedApiKey.create("cipher-text", "sk-00...9999");
      expect(key.getHint()).toBe("sk-00...9999");
    });
  });

  describe("equals", () => {
    it("should return true when encrypted values are identical", () => {
      const a = EncryptedApiKey.create("same-cipher", "hint-a");
      const b = EncryptedApiKey.create("same-cipher", "hint-b"); // hint differs but value same

      expect(a.equals(b)).toBe(true);
    });

    it("should return false when encrypted values differ", () => {
      const a = EncryptedApiKey.create("cipher-a", "hint");
      const b = EncryptedApiKey.create("cipher-b", "hint");

      expect(a.equals(b)).toBe(false);
    });
  });

  describe("immutability", () => {
    it("should be frozen after creation", () => {
      const key = EncryptedApiKey.create("enc-val", "sk-1...abc");
      expect(Object.isFrozen(key)).toBe(true);
    });
  });
});
