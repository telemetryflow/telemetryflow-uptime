import { AlertPolicy, AlertPolicyProps } from "../AlertPolicy";

describe("AlertPolicy", () => {
  describe("create()", () => {
    it("should create a policy with a name", () => {
      const policy = AlertPolicy.create({ name: "High CPU Response" });
      expect(policy.getName()).toBe("High CPU Response");
      expect(policy.getDescription()).toBeUndefined();
      expect(policy.getRunbookUrl()).toBeUndefined();
    });

    it("should create a policy with full details", () => {
      const policy = AlertPolicy.create({
        name: "Database Outage",
        description: "Primary DB unreachable",
        runbookUrl: "https://wiki.example.com/runbooks/db-outage",
      });
      expect(policy.getName()).toBe("Database Outage");
      expect(policy.getDescription()).toBe("Primary DB unreachable");
      expect(policy.getRunbookUrl()).toBe(
        "https://wiki.example.com/runbooks/db-outage",
      );
    });

    it("should trim the name", () => {
      const policy = AlertPolicy.create({ name: "  Padded  " });
      expect(policy.getName()).toBe("Padded");
    });

    it("should throw when name is missing", () => {
      expect(() => AlertPolicy.create({ name: "" })).toThrow();
      expect(() => AlertPolicy.create({ name: "   " })).toThrow();
      expect(() =>
        AlertPolicy.create({ name: undefined as unknown as string }),
      ).toThrow();
    });

    it("should throw when name exceeds max length", () => {
      expect(() =>
        AlertPolicy.create({ name: "x".repeat(256) }),
      ).toThrow();
    });

    it("should throw when description exceeds max length", () => {
      expect(() =>
        AlertPolicy.create({ name: "ok", description: "x".repeat(2001) }),
      ).toThrow();
    });

    it("should reject invalid runbook URLs", () => {
      expect(() =>
        AlertPolicy.create({ name: "ok", runbookUrl: "not-a-url" }),
      ).toThrow();
      expect(() =>
        AlertPolicy.create({ name: "ok", runbookUrl: "ftp://example.com/x" }),
      ).toThrow();
    });

    it("should accept http and https runbook URLs", () => {
      expect(
        AlertPolicy.create({ name: "a", runbookUrl: "http://example.com" }).getRunbookUrl(),
      ).toBe("http://example.com");
      expect(
        AlertPolicy.create({ name: "a", runbookUrl: "https://example.com" }).getRunbookUrl(),
      ).toBe("https://example.com");
    });

    it("should reject runbook URLs pointing at private/loopback/link-local hosts (SSRF guard)", () => {
      expect(() =>
        AlertPolicy.create({ name: "a", runbookUrl: "http://127.0.0.1/" }),
      ).toThrow();
      expect(() =>
        AlertPolicy.create({ name: "a", runbookUrl: "http://169.254.169.254/latest/meta-data/" }),
      ).toThrow();
      expect(() =>
        AlertPolicy.create({ name: "a", runbookUrl: "http://10.0.0.5/" }),
      ).toThrow();
      expect(() =>
        AlertPolicy.create({ name: "a", runbookUrl: "http://localhost/" }),
      ).toThrow();
    });
  });

  describe("toJSON() / fromJSON()", () => {
    it("should round-trip through JSON", () => {
      const props: AlertPolicyProps = {
        name: "Network Packet Loss",
        description: "Sustained loss > 2%",
        runbookUrl: "https://wiki.example.com/net-loss",
      };
      const policy = AlertPolicy.create(props);
      const json = policy.toJSON();
      expect(json).toEqual(props);
      const restored = AlertPolicy.fromJSON(json);
      expect(restored.toJSON()).toEqual(props);
    });

    it("should omit undefined optional fields from JSON", () => {
      const policy = AlertPolicy.create({ name: "Only Name" });
      expect(policy.toJSON()).toEqual({ name: "Only Name" });
    });
  });

  describe("equals()", () => {
    it("should be equal when all fields match", () => {
      const a = AlertPolicy.create({ name: "X", description: "d" });
      const b = AlertPolicy.create({ name: "X", description: "d" });
      expect(a.equals(b)).toBe(true);
    });

    it("should differ when any field differs", () => {
      const a = AlertPolicy.create({ name: "X" });
      const b = AlertPolicy.create({ name: "Y" });
      expect(a.equals(b)).toBe(false);
    });
  });
});
