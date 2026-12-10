import { maskPii, maskedPreview } from "../PiiMasker";

/**
 * AI Observability — PiiMasker unit tests.
 *
 * Grounds the Audy-critical guarantee that any prompt/completion preview or judge
 * explanation persisted by the module is redacted + bounded before it hits the DB.
 */
describe("PiiMasker.maskPii", () => {
  it("returns empty string for empty input", () => {
    // Arrange / Act / Assert
    expect(maskPii("")).toBe("");
  });

  it("redacts email addresses", () => {
    const out = maskPii("contact me at jane.doe@example.com please");
    expect(out).toContain("[REDACTED_EMAIL]");
    expect(out).not.toContain("jane.doe@example.com");
  });

  it("redacts sk- style API secrets", () => {
    const out = maskPii("key sk-ABCDEF0123456789ABCDEF used");
    expect(out).toContain("[REDACTED_SECRET]");
    expect(out).not.toContain("sk-ABCDEF0123456789ABCDEF");
  });

  it("redacts Bearer tokens", () => {
    const out = maskPii("Authorization: Bearer abcDEF123456._-token");
    expect(out).toContain("[REDACTED_SECRET]");
    expect(out).not.toContain("abcDEF123456._-token");
  });

  it("redacts AWS access key ids", () => {
    const out = maskPii("aws AKIAIOSFODNN7EXAMPLE end");
    expect(out).toContain("[REDACTED_SECRET]");
    expect(out).not.toContain("AKIAIOSFODNN7EXAMPLE");
  });

  it("redacts card-like digit sequences", () => {
    const out = maskPii("card 4111 1111 1111 1111 charged");
    expect(out).toContain("[REDACTED_CARD]");
    expect(out).not.toContain("4111 1111 1111 1111");
  });

  it("leaves ordinary prose untouched", () => {
    const text = "The agent completed the retrieval step in 42ms.";
    expect(maskPii(text)).toBe(text);
  });
});

describe("PiiMasker.maskedPreview", () => {
  it("masks and hard-truncates over the max length", () => {
    const long = "a".repeat(50);
    const out = maskedPreview(long, 10);
    expect(out.endsWith("…[truncated]")).toBe(true);
    expect(out.length).toBeLessThan(long.length);
  });

  it("does not truncate short input", () => {
    const out = maskedPreview("short text", 100);
    expect(out).toBe("short text");
  });

  it("stringifies non-string input before masking", () => {
    const out = maskedPreview({ email: "a@b.com" }, 200);
    expect(out).toContain("[REDACTED_EMAIL]");
    expect(out).not.toContain("a@b.com");
  });

  it("handles nullish input without leaking or throwing", () => {
    // null/undefined are JSON-stringified against a "" fallback → '""'.
    expect(maskedPreview(null, 100)).toBe('""');
    expect(maskedPreview(undefined, 100)).toBe('""');
  });
});
