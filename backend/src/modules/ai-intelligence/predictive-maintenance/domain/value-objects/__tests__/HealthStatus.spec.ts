import { HealthStatusEnum, type HealthStatus } from "../HealthStatus";

describe("HealthStatus", () => {
  describe("HealthStatusEnum", () => {
    it("should map HEALTHY to 'healthy'", () => {
      expect(HealthStatusEnum.HEALTHY).toBe("healthy");
    });

    it("should map WARNING to 'warning'", () => {
      expect(HealthStatusEnum.WARNING).toBe("warning");
    });

    it("should map DEGRADING to 'degrading'", () => {
      expect(HealthStatusEnum.DEGRADING).toBe("degrading");
    });

    it("should map CRITICAL to 'critical'", () => {
      expect(HealthStatusEnum.CRITICAL).toBe("critical");
    });

    it("should map FAILING to 'failing'", () => {
      expect(HealthStatusEnum.FAILING).toBe("failing");
    });

    it("should have exactly five members", () => {
      const values = Object.values(HealthStatusEnum);
      expect(values).toHaveLength(5);
    });
  });

  describe("HealthStatus type", () => {
    it("should accept all valid status strings", () => {
      const statuses: HealthStatus[] = [
        "healthy",
        "warning",
        "degrading",
        "critical",
        "failing",
      ];
      statuses.forEach((s) => expect(typeof s).toBe("string"));
    });
  });
});
