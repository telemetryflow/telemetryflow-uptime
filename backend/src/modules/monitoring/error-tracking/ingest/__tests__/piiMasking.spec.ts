import { maskPii, maskTags } from "../piiMasking";

describe("maskPii (spec §5.4 / §15)", () => {
  it("masks email addresses", () => {
    expect(maskPii("failed for user jane.doe@example.com")).toBe(
      "failed for user [email]",
    );
  });

  it("masks IPv4 addresses", () => {
    expect(maskPii("connection refused from 192.168.1.42")).toBe(
      "connection refused from [ip]",
    );
  });

  it("masks card-like digit runs", () => {
    expect(maskPii("charge failed 4111 1111 1111 1111")).toBe("charge failed [card]");
  });

  it("masks bearer tokens and key=value secrets", () => {
    expect(maskPii("Authorization: Bearer abc123def456ghi")).toContain("Bearer [token]");
    expect(maskPii("api_key=supersecretvalue123")).toBe("api_key=[redacted]");
  });

  it("masks long opaque tokens", () => {
    const masked = maskPii("token is aGVsbG8gd29ybGQgdGhpcyBpcyBsb25n");
    expect(masked).toBe("token is [token]");
  });

  it("preserves ordinary error text and short numbers", () => {
    expect(maskPii("User 42 not found")).toBe("User 42 not found");
    expect(maskPii("NullPointerException at line 10")).toBe(
      "NullPointerException at line 10",
    );
  });

  it("returns '' for empty/undefined and never mutates input", () => {
    expect(maskPii("")).toBe("");
    expect(maskPii(undefined)).toBe("");
    expect(maskPii(null)).toBe("");
    const original = "x@y.com";
    maskPii(original);
    expect(original).toBe("x@y.com");
  });

  it("maskTags returns a new object with masked values", () => {
    const out = maskTags({ email: "a@b.com", service: "api" });
    expect(out).toEqual({ email: "[email]", service: "api" });
  });
});
