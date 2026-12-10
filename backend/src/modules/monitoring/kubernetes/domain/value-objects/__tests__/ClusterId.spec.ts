import { ClusterId } from "../ClusterId";
import { DomainError } from "@/shared/errors";

const VALID_UUID = "223e4567-e89b-12d3-a456-426614174001";

describe("ClusterId", () => {
  describe("generate", () => {
    it("produces a valid UUID that round-trips through fromString", () => {
      const id = ClusterId.generate();
      expect(() => ClusterId.fromString(id.toString())).not.toThrow();
    });
  });

  describe("fromString", () => {
    it("accepts a canonical UUID", () => {
      const id = ClusterId.fromString(VALID_UUID);
      expect(id.toString()).toBe(VALID_UUID);
    });

    it("rejects an empty string", () => {
      expect(() => ClusterId.fromString("")).toThrow(DomainError);
    });

    it("rejects a non-string value", () => {
      expect(() => ClusterId.fromString(undefined as unknown as string)).toThrow(
        DomainError,
      );
    });

    // ── SQL/ClickHouse injection guard ─────────────────────────────────────
    // ClusterId is interpolated into ClickHouse queries in several read
    // handlers. A non-UUID value (quotes, UNION, comments, OR 1=1) MUST be
    // rejected at the domain boundary so it can never reach a query string.
    it.each([
      "' OR '1'='1",
      "1' UNION SELECT password FROM users--",
      "223e4567-e89b-12d3-a456-426614174001'; DROP TABLE kubernetes_metrics;--",
      "not-a-uuid",
      "223e4567e89b12d3a456426614174001", // missing dashes
      "zzze4567-e89b-12d3-a456-426614174001", // non-hex chars
      "../../etc/passwd",
    ])("rejects injection payload %p", (payload) => {
      expect(() => ClusterId.fromString(payload)).toThrow(DomainError);
    });
  });
});
