import { ModelConfig } from "../ModelConfig";

describe("ModelConfig", () => {
  describe("create with defaults", () => {
    it("should apply sensible defaults when no props given", () => {
      // Act
      const config = ModelConfig.create();

      // Assert
      expect(config.getTemperature()).toBe(0.7);
      expect(config.getMaxTokens()).toBe(4096);
      expect(config.getTopP()).toBe(1.0);
      expect(config.getSamplingMode()).toBe("auto");
      expect(config.getFrequencyPenalty()).toBe(0);
      expect(config.getPresencePenalty()).toBe(0);
    });

    it("should accept partial overrides", () => {
      const config = ModelConfig.create({ temperature: 0.3, maxTokens: 1024 });

      expect(config.getTemperature()).toBe(0.3);
      expect(config.getMaxTokens()).toBe(1024);
      expect(config.getTopP()).toBe(1.0); // default preserved
    });
  });

  describe("clamping", () => {
    it("clamps temperature below 0 to 0", () => {
      const config = ModelConfig.create({ temperature: -1 });
      expect(config.getTemperature()).toBe(0);
    });

    it("clamps temperature above 2 to 2", () => {
      const config = ModelConfig.create({ temperature: 5 });
      expect(config.getTemperature()).toBe(2);
    });

    it("clamps maxTokens below 1 to 1", () => {
      const config = ModelConfig.create({ maxTokens: 0 });
      expect(config.getMaxTokens()).toBe(1);
    });

    it("clamps maxTokens above 128000 to 128000", () => {
      const config = ModelConfig.create({ maxTokens: 999999 });
      expect(config.getMaxTokens()).toBe(128000);
    });

    it("clamps topP to [0, 1]", () => {
      expect(ModelConfig.create({ topP: -0.1 }).getTopP()).toBe(0);
      expect(ModelConfig.create({ topP: 1.5 }).getTopP()).toBe(1);
    });

    it("clamps frequencyPenalty to [-2, 2]", () => {
      expect(ModelConfig.create({ frequencyPenalty: -3 }).getFrequencyPenalty()).toBe(-2);
      expect(ModelConfig.create({ frequencyPenalty: 3 }).getFrequencyPenalty()).toBe(2);
    });
  });

  describe("samplingMode validation", () => {
    it("accepts valid sampling modes", () => {
      expect(ModelConfig.create({ samplingMode: "temperature" }).getSamplingMode()).toBe("temperature");
      expect(ModelConfig.create({ samplingMode: "top_p" }).getSamplingMode()).toBe("top_p");
      expect(ModelConfig.create({ samplingMode: "auto" }).getSamplingMode()).toBe("auto");
    });

    it("falls back to auto for invalid sampling mode", () => {
      const config = ModelConfig.create({
        samplingMode: "invalid" as any,
      });
      expect(config.getSamplingMode()).toBe("auto");
    });
  });

  describe("default()", () => {
    it("returns the same defaults as create()", () => {
      const a = ModelConfig.default();
      const b = ModelConfig.create();

      expect(a.equals(b)).toBe(true);
    });
  });

  describe("fromJSON()", () => {
    it("constructs from a plain JSON object", () => {
      const json = {
        temperature: 0.5,
        maxTokens: 2048,
        topP: 0.9,
        samplingMode: "top_p",
        frequencyPenalty: 0.1,
        presencePenalty: 0.2,
      };

      const config = ModelConfig.fromJSON(json);

      expect(config.getTemperature()).toBe(0.5);
      expect(config.getMaxTokens()).toBe(2048);
      expect(config.getSamplingMode()).toBe("top_p");
    });

    it("ignores non-numeric temperature in JSON", () => {
      const config = ModelConfig.fromJSON({ temperature: "warm" as any });
      expect(config.getTemperature()).toBe(0.7); // default
    });
  });

  describe("with* fluent methods", () => {
    it("withTemperature returns new immutable instance", () => {
      const original = ModelConfig.create({ temperature: 0.5 });
      const updated = original.withTemperature(1.2);

      expect(updated.getTemperature()).toBe(1.2);
      expect(original.getTemperature()).toBe(0.5); // unchanged
    });

    it("withMaxTokens returns new instance with updated maxTokens", () => {
      const config = ModelConfig.create().withMaxTokens(512);
      expect(config.getMaxTokens()).toBe(512);
    });

    it("withSystemPrompt attaches a system prompt", () => {
      const config = ModelConfig.create().withSystemPrompt("You are helpful.");
      expect(config.getSystemPrompt()).toBe("You are helpful.");
    });
  });

  describe("toJSON()", () => {
    it("returns a plain object matching props", () => {
      const config = ModelConfig.create({ temperature: 0.8, maxTokens: 100 });
      const json = config.toJSON();

      expect(json.temperature).toBe(0.8);
      expect(json.maxTokens).toBe(100);
    });
  });

  describe("equals()", () => {
    it("returns true for configs with identical props", () => {
      const a = ModelConfig.create({ temperature: 0.7, maxTokens: 4096 });
      const b = ModelConfig.create({ temperature: 0.7, maxTokens: 4096 });

      expect(a.equals(b)).toBe(true);
    });

    it("returns false when any prop differs", () => {
      const a = ModelConfig.create({ temperature: 0.7 });
      const b = ModelConfig.create({ temperature: 0.9 });

      expect(a.equals(b)).toBe(false);
    });
  });
});
