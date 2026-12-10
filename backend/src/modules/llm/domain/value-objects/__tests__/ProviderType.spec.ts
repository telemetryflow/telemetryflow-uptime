import { ProviderType, ProviderTypeEnum } from "../ProviderType";

describe("ProviderType", () => {
  describe("static factories", () => {
    it("anthropic() returns ANTHROPIC enum value", () => {
      const pt = ProviderType.anthropic();
      expect(pt.getValue()).toBe(ProviderTypeEnum.ANTHROPIC);
    });

    it("claude() maps to ANTHROPIC (alias)", () => {
      const pt = ProviderType.claude();
      expect(pt.getValue()).toBe(ProviderTypeEnum.ANTHROPIC);
    });

    it("openai() returns OPENAI", () => {
      expect(ProviderType.openai().getValue()).toBe(ProviderTypeEnum.OPENAI);
    });

    it("gemini() maps to GOOGLE (alias)", () => {
      expect(ProviderType.gemini().getValue()).toBe(ProviderTypeEnum.GOOGLE);
    });

    it("ollama() returns OLLAMA", () => {
      expect(ProviderType.ollama().getValue()).toBe(ProviderTypeEnum.OLLAMA);
    });

    it("custom() returns CUSTOM", () => {
      expect(ProviderType.custom().getValue()).toBe(ProviderTypeEnum.CUSTOM);
    });
  });

  describe("fromString", () => {
    it("resolves 'claude' to ANTHROPIC", () => {
      const pt = ProviderType.fromString("claude");
      expect(pt.getValue()).toBe(ProviderTypeEnum.ANTHROPIC);
    });

    it("resolves 'gemini' to GOOGLE", () => {
      const pt = ProviderType.fromString("gemini");
      expect(pt.getValue()).toBe(ProviderTypeEnum.GOOGLE);
    });

    it("is case-insensitive", () => {
      expect(ProviderType.fromString("OpenAI").getValue()).toBe(
        ProviderTypeEnum.OPENAI,
      );
      expect(ProviderType.fromString("OLLAMA").getValue()).toBe(
        ProviderTypeEnum.OLLAMA,
      );
    });

    it("throws for unknown provider string", () => {
      expect(() => ProviderType.fromString("unknown-llm")).toThrow(
        "Invalid provider type: unknown-llm",
      );
    });
  });

  describe("toString", () => {
    it("returns the enum string value", () => {
      expect(ProviderType.openai().toString()).toBe("openai");
      expect(ProviderType.anthropic().toString()).toBe("anthropic");
    });
  });

  describe("equals", () => {
    it("returns true for same provider type", () => {
      const a = ProviderType.openai();
      const b = ProviderType.openai();
      expect(a.equals(b)).toBe(true);
    });

    it("returns false for different provider types", () => {
      expect(ProviderType.openai().equals(ProviderType.anthropic())).toBe(
        false,
      );
    });

    it("claude and anthropic are equal (same underlying enum)", () => {
      expect(ProviderType.claude().equals(ProviderType.anthropic())).toBe(true);
    });
  });

  describe("getDefaultBaseUrl", () => {
    it("returns Anthropic API URL for anthropic", () => {
      expect(ProviderType.anthropic().getDefaultBaseUrl()).toBe(
        "https://api.anthropic.com",
      );
    });

    it("returns OpenAI API URL for openai", () => {
      expect(ProviderType.openai().getDefaultBaseUrl()).toBe(
        "https://api.openai.com/v1",
      );
    });

    it("returns localhost URL for ollama", () => {
      expect(ProviderType.ollama().getDefaultBaseUrl()).toContain("localhost");
    });

    it("returns empty string for custom", () => {
      expect(ProviderType.custom().getDefaultBaseUrl()).toBe("");
    });
  });

  describe("getDefaultModels", () => {
    it("returns non-empty array for known providers", () => {
      expect(ProviderType.anthropic().getDefaultModels().length).toBeGreaterThan(0);
      expect(ProviderType.openai().getDefaultModels().length).toBeGreaterThan(0);
    });

    it("returns empty array for custom", () => {
      expect(ProviderType.custom().getDefaultModels()).toEqual([]);
    });
  });

  describe("getDisplayName", () => {
    it("returns human-readable name for anthropic", () => {
      expect(ProviderType.anthropic().getDisplayName()).toBe("Claude (Anthropic)");
    });

    it("returns human-readable name for custom", () => {
      expect(ProviderType.custom().getDisplayName()).toBe("Custom Provider");
    });
  });

  describe("requiresBaseUrl", () => {
    it("requires base URL for custom and ollama", () => {
      expect(ProviderType.custom().requiresBaseUrl()).toBe(true);
      expect(ProviderType.ollama().requiresBaseUrl()).toBe(true);
    });

    it("does not require base URL for cloud providers", () => {
      expect(ProviderType.anthropic().requiresBaseUrl()).toBe(false);
      expect(ProviderType.openai().requiresBaseUrl()).toBe(false);
    });
  });
});
