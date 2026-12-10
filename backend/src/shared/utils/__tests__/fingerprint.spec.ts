import {
  computeFingerprint,
  hashFingerprint,
  alertFingerprint,
} from "../fingerprint";

describe("fingerprint utils", () => {
  describe("computeFingerprint", () => {
    it("is order-independent (same fields, any input order → same result)", () => {
      const a = computeFingerprint({ service: "api", level: "error" });
      const b = computeFingerprint({ level: "error", service: "api" });
      expect(a).toBe(b);
      expect(a).toBe("level=error,service=api");
    });

    it("drops empty/nullish values so absent labels don't change identity", () => {
      const withEmpty = computeFingerprint({
        service: "api",
        region: "",
        zone: undefined,
        team: null,
      });
      const without = computeFingerprint({ service: "api" });
      expect(withEmpty).toBe(without);
      expect(withEmpty).toBe("service=api");
    });

    it("serializes number/boolean values deterministically", () => {
      expect(computeFingerprint({ port: 443, tls: true })).toBe(
        "port=443,tls=true",
      );
    });

    it("matches the AlertInstance fingerprint label format", () => {
      // AlertInstance builds `${ruleId}:${computeFingerprint(labels)}`.
      const ruleId = "rule-1";
      const labels = { service: "api", level: "error" };
      expect(`${ruleId}:${computeFingerprint(labels)}`).toBe(
        "rule-1:level=error,service=api",
      );
    });
  });

  describe("alertFingerprint", () => {
    it("prefixes the rule id to the sorted labels (order-independent)", () => {
      expect(alertFingerprint("rule-1", { service: "api", level: "error" })).toBe(
        "rule-1:level=error,service=api",
      );
      expect(alertFingerprint("rule-1", { level: "error", service: "api" })).toBe(
        alertFingerprint("rule-1", { service: "api", level: "error" }),
      );
    });

    it("equals the legacy `${ruleId}:${computeFingerprint(labels)}` form", () => {
      const ruleId = "r";
      const labels = { b: "2", a: "1" };
      expect(alertFingerprint(ruleId, labels)).toBe(
        `${ruleId}:${computeFingerprint(labels)}`,
      );
    });
  });

  describe("hashFingerprint", () => {
    it("returns a stable 64-char sha256 hex digest", () => {
      const h = hashFingerprint({ service: "api", level: "error" });
      expect(h).toMatch(/^[0-9a-f]{64}$/);
      expect(hashFingerprint({ level: "error", service: "api" })).toBe(h);
    });

    it("accepts an already-computed canonical string", () => {
      const raw = computeFingerprint({ service: "api" });
      expect(hashFingerprint(raw)).toBe(hashFingerprint({ service: "api" }));
    });
  });
});
