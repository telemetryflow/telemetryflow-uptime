import {
  validatePolicyPayload,
  PolicyValidationError,
} from "./policy-validation";

/**
 * Wave 7 — unit coverage for the agent dimension-policy validator (Audy gate).
 * A policy authored by an operator is executed remotely by TFO-Agent collectors,
 * so an unsafe regex, an injection-shaped attribute name, or an oversized rule
 * must never leave the platform.
 */
describe("validatePolicyPayload", () => {
  it("accepts a well-formed allowlist / caps / normalization payload", () => {
    // Act
    const out = validatePolicyPayload({
      allowlist: ["http.method", "k8s.namespace"],
      caps: [{ attribute: "http.url", maxUnique: 5000 }],
      normalizationRules: [
        { attribute: "http.url", type: "url" },
        {
          attribute: "db.statement",
          type: "regex_replace",
          pattern: "[0-9]+",
          replacement: ":id",
        },
      ],
    });

    // Assert
    expect(out.allowlist).toEqual(["http.method", "k8s.namespace"]);
    expect(out.caps[0]).toEqual({ attribute: "http.url", maxUnique: 5000 });
    expect(out.normalizationRules).toHaveLength(2);
  });

  it("de-duplicates allowlist entries", () => {
    // Act
    const out = validatePolicyPayload({ allowlist: ["a.b", "a.b", "c.d"] });

    // Assert
    expect(out.allowlist).toEqual(["a.b", "c.d"]);
  });

  it("defaults missing sections to empty arrays", () => {
    // Act
    const out = validatePolicyPayload({});

    // Assert
    expect(out).toEqual({ allowlist: [], caps: [], normalizationRules: [] });
  });

  it("rejects an attribute name with injection-shaped characters", () => {
    // Act / Assert
    expect(() =>
      validatePolicyPayload({ allowlist: ["drop table; --"] }),
    ).toThrow(PolicyValidationError);
  });

  it("rejects a regex with a nested quantifier (ReDoS)", () => {
    // Act / Assert
    expect(() =>
      validatePolicyPayload({
        normalizationRules: [
          {
            attribute: "http.url",
            type: "regex_replace",
            pattern: "(a+)+",
            replacement: "x",
          },
        ],
      }),
    ).toThrow(/ReDoS/);
  });

  it("rejects a regex that does not compile", () => {
    // Act / Assert
    expect(() =>
      validatePolicyPayload({
        normalizationRules: [
          {
            attribute: "http.url",
            type: "regex_replace",
            pattern: "([unclosed",
            replacement: "x",
          },
        ],
      }),
    ).toThrow(PolicyValidationError);
  });

  it("rejects an over-long regex pattern", () => {
    // Arrange
    const pattern = "a".repeat(257);

    // Act / Assert
    expect(() =>
      validatePolicyPayload({
        normalizationRules: [
          { attribute: "x.y", type: "regex_replace", pattern, replacement: "" },
        ],
      }),
    ).toThrow(/256/);
  });

  it("rejects regex_replace missing a pattern", () => {
    // Act / Assert
    expect(() =>
      validatePolicyPayload({
        normalizationRules: [{ attribute: "x.y", type: "regex_replace" }],
      }),
    ).toThrow(PolicyValidationError);
  });

  it("rejects an unknown normalization type", () => {
    // Act / Assert
    expect(() =>
      validatePolicyPayload({
        normalizationRules: [{ attribute: "x.y", type: "explode" as never }],
      }),
    ).toThrow(PolicyValidationError);
  });

  it("rejects a cap with an out-of-range maxUnique", () => {
    // Act / Assert
    expect(() =>
      validatePolicyPayload({ caps: [{ attribute: "x.y", maxUnique: 0 }] }),
    ).toThrow(PolicyValidationError);
  });

  it("rejects duplicate cap attributes", () => {
    // Act / Assert
    expect(() =>
      validatePolicyPayload({
        caps: [
          { attribute: "x.y", maxUnique: 10 },
          { attribute: "x.y", maxUnique: 20 },
        ],
      }),
    ).toThrow(/duplicate/);
  });

  it("enforces the allowlist size cap", () => {
    // Arrange
    const allowlist = Array.from({ length: 501 }, (_, i) => `a.b${i}`);

    // Act / Assert
    expect(() => validatePolicyPayload({ allowlist })).toThrow(/exceeds/);
  });
});
