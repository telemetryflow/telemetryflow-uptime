import {
  MaskingRule,
  MaskingRuleProps,
  MatchType,
  MaskType,
  TargetField,
  BuiltinPattern,
} from "../MaskingRule";

const makeProps = (overrides: Partial<MaskingRuleProps> = {}): MaskingRuleProps => ({
  id: "rule-1",
  name: "Email Rule",
  enabled: true,
  priority: 10,
  targetField: TargetField.BODY,
  matchType: MatchType.BUILTIN,
  builtinPattern: BuiltinPattern.EMAIL,
  maskType: MaskType.REDACT,
  ...overrides,
});

describe("MaskingRule", () => {
  describe("constructor", () => {
    it("should assign all provided props", () => {
      // Arrange
      const props = makeProps({ description: "Masks emails", fieldKey: "user.email" });

      // Act
      const rule = new MaskingRule(props);

      // Assert
      expect(rule.id).toBe("rule-1");
      expect(rule.name).toBe("Email Rule");
      expect(rule.description).toBe("Masks emails");
      expect(rule.enabled).toBe(true);
      expect(rule.priority).toBe(10);
      expect(rule.targetField).toBe(TargetField.BODY);
      expect(rule.matchType).toBe(MatchType.BUILTIN);
      expect(rule.builtinPattern).toBe(BuiltinPattern.EMAIL);
      expect(rule.maskType).toBe(MaskType.REDACT);
      expect(rule.fieldKey).toBe("user.email");
    });

    it("should default replacement to '[REDACTED]' when not provided", () => {
      // Arrange & Act
      const rule = new MaskingRule(makeProps());

      // Assert
      expect(rule.replacement).toBe("[REDACTED]");
    });

    it("should use the provided replacement string", () => {
      // Arrange & Act
      const rule = new MaskingRule(makeProps({ replacement: "***" }));

      // Assert
      expect(rule.replacement).toBe("***");
    });

    it("should default truncateLength to 4 when not provided", () => {
      // Arrange & Act
      const rule = new MaskingRule(makeProps());

      // Assert
      expect(rule.truncateLength).toBe(4);
    });

    it("should use the provided truncateLength", () => {
      // Arrange & Act
      const rule = new MaskingRule(makeProps({ truncateLength: 8 }));

      // Assert
      expect(rule.truncateLength).toBe(8);
    });
  });

  describe("apply()", () => {
    it("should return the value unchanged when the rule is disabled", () => {
      // Arrange
      const rule = new MaskingRule(makeProps({ enabled: false }));

      // Act & Assert
      expect(rule.apply("user@example.com")).toBe("user@example.com");
    });

    it("should return the value unchanged when the input is an empty string", () => {
      // Arrange
      const rule = new MaskingRule(makeProps());

      // Act & Assert
      expect(rule.apply("")).toBe("");
    });

    it("should redact an email address using BUILTIN + REDACT", () => {
      // Arrange
      const rule = new MaskingRule(
        makeProps({
          matchType: MatchType.BUILTIN,
          builtinPattern: BuiltinPattern.EMAIL,
          maskType: MaskType.REDACT,
        }),
      );

      // Act
      const result = rule.apply("Contact us at user@example.com for details.");

      // Assert
      expect(result).toBe("Contact us at [REDACTED] for details.");
    });

    it("should hash matched text to a 16-char hex string with HASH maskType", () => {
      // Arrange
      const rule = new MaskingRule(
        makeProps({
          matchType: MatchType.BUILTIN,
          builtinPattern: BuiltinPattern.EMAIL,
          maskType: MaskType.HASH,
        }),
      );

      // Act
      const result = rule.apply("user@example.com");

      // Assert
      expect(result).toMatch(/^[0-9a-f]{16}$/);
      expect(result).not.toBe("user@example.com");
    });

    it("should replace matched text with a custom string using REPLACE maskType", () => {
      // Arrange
      const rule = new MaskingRule(
        makeProps({
          matchType: MatchType.EXACT,
          customPattern: "secret-token",
          maskType: MaskType.REPLACE,
          replacement: "[REPLACED]",
        }),
      );

      // Act
      const result = rule.apply("Bearer secret-token was used.");

      // Assert
      expect(result).toBe("Bearer [REPLACED] was used.");
    });

    it("should truncate matched text with TRUNCATE maskType", () => {
      // Arrange
      const rule = new MaskingRule(
        makeProps({
          matchType: MatchType.EXACT,
          customPattern: "longword",
          maskType: MaskType.TRUNCATE,
          truncateLength: 4,
        }),
      );

      // Act
      const result = rule.apply("start longword end");

      // Assert
      expect(result).toBe("start long... end");
    });

    it("should not truncate when matched value length is <= truncateLength", () => {
      // Arrange
      const rule = new MaskingRule(
        makeProps({
          matchType: MatchType.EXACT,
          customPattern: "ab",
          maskType: MaskType.TRUNCATE,
          truncateLength: 10,
        }),
      );

      // Act & Assert
      expect(rule.apply("test ab done")).toBe("test ab done");
    });

    it("should apply REGEX matchType to redact matching patterns", () => {
      // Arrange
      const rule = new MaskingRule(
        makeProps({
          matchType: MatchType.REGEX,
          customPattern: "\\d{4}",
          maskType: MaskType.REDACT,
        }),
      );

      // Act
      const result = rule.apply("Card ends in 1234");

      // Assert
      expect(result).toBe("Card ends in [REDACTED]");
    });

    it("should return the value unchanged for an invalid regex pattern", () => {
      // Arrange
      const rule = new MaskingRule(
        makeProps({
          matchType: MatchType.REGEX,
          customPattern: "[invalid regex(",
          maskType: MaskType.REDACT,
        }),
      );

      // Act & Assert
      expect(rule.apply("some value")).toBe("some value");
    });

    it("should return the value unchanged when BUILTIN matchType has no builtinPattern", () => {
      // Arrange
      const rule = new MaskingRule(
        makeProps({
          matchType: MatchType.BUILTIN,
          builtinPattern: undefined,
          maskType: MaskType.REDACT,
        }),
      );

      // Act & Assert
      expect(rule.apply("user@example.com")).toBe("user@example.com");
    });

    it("should return the value unchanged when REGEX matchType has no customPattern", () => {
      // Arrange
      const rule = new MaskingRule(
        makeProps({
          matchType: MatchType.REGEX,
          customPattern: undefined,
          maskType: MaskType.REDACT,
        }),
      );

      // Act & Assert
      expect(rule.apply("some value")).toBe("some value");
    });

    it("should replace all occurrences when multiple matches exist", () => {
      // Arrange
      const rule = new MaskingRule(
        makeProps({
          matchType: MatchType.EXACT,
          customPattern: "pw",
          maskType: MaskType.REDACT,
          replacement: "[X]",
        }),
      );

      // Act
      const result = rule.apply("pw stored as pw in system");

      // Assert
      expect(result).toBe("[X] stored as [X] in system");
    });

    it("should detect SSN with BUILTIN pattern", () => {
      // Arrange
      const rule = new MaskingRule(
        makeProps({
          matchType: MatchType.BUILTIN,
          builtinPattern: BuiltinPattern.SSN,
          maskType: MaskType.REDACT,
          replacement: "[SSN]",
        }),
      );

      // Act
      const result = rule.apply("User SSN is 123-45-6789");

      // Assert
      expect(result).toBe("User SSN is [SSN]");
    });
  });

  describe("toJSON()", () => {
    it("should return all fields as a plain object", () => {
      // Arrange
      const props = makeProps({
        description: "Masks emails",
        fieldKey: "attr.email",
        customPattern: "\\S+@\\S+",
        replacement: "***",
        truncateLength: 6,
      });
      const rule = new MaskingRule(props);

      // Act
      const json = rule.toJSON();

      // Assert
      expect(json.id).toBe("rule-1");
      expect(json.name).toBe("Email Rule");
      expect(json.description).toBe("Masks emails");
      expect(json.enabled).toBe(true);
      expect(json.priority).toBe(10);
      expect(json.targetField).toBe(TargetField.BODY);
      expect(json.matchType).toBe(MatchType.BUILTIN);
      expect(json.builtinPattern).toBe(BuiltinPattern.EMAIL);
      expect(json.customPattern).toBe("\\S+@\\S+");
      expect(json.maskType).toBe(MaskType.REDACT);
      expect(json.replacement).toBe("***");
      expect(json.truncateLength).toBe(6);
      expect(json.fieldKey).toBe("attr.email");
    });

    it("should produce output that can reconstruct an equivalent MaskingRule", () => {
      // Arrange
      const rule = new MaskingRule(makeProps());

      // Act
      const json = rule.toJSON();
      const reconstituted = new MaskingRule(json);

      // Assert
      expect(reconstituted.id).toBe(rule.id);
      expect(reconstituted.maskType).toBe(rule.maskType);
      expect(reconstituted.replacement).toBe(rule.replacement);
    });
  });
});
