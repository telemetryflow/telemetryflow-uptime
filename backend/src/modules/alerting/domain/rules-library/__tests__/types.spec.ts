import {
  DefaultThresholds,
  DefaultDurations,
  DefaultIntervals,
  RuleCategory,
  AlertSourceType,
  QueryLanguage,
} from "../types";

describe("rules-library/types", () => {
  describe("DefaultThresholds", () => {
    it("should define CPU warning threshold at 80", () => {
      expect(DefaultThresholds.CPU_USAGE_WARNING).toBe(80);
    });

    it("should define CPU critical threshold at 90", () => {
      expect(DefaultThresholds.CPU_USAGE_CRITICAL).toBe(90);
    });

    it("should define memory warning threshold at 80", () => {
      expect(DefaultThresholds.MEMORY_USAGE_WARNING).toBe(80);
    });

    it("should define SSL expiry critical threshold at 7 days", () => {
      expect(DefaultThresholds.SSL_EXPIRY_CRITICAL_DAYS).toBe(7);
    });

    it("should define disk usage critical threshold at 90", () => {
      expect(DefaultThresholds.DISK_USAGE_CRITICAL).toBe(90);
    });
  });

  describe("DefaultDurations", () => {
    it("should define INSTANT as 0s", () => {
      expect(DefaultDurations.INSTANT).toBe("0s");
    });

    it("should define MEDIUM as 5m", () => {
      expect(DefaultDurations.MEDIUM).toBe("5m");
    });

    it("should define HOUR as 1h", () => {
      expect(DefaultDurations.HOUR).toBe("1h");
    });
  });

  describe("DefaultIntervals", () => {
    it("should define FAST as 15s", () => {
      expect(DefaultIntervals.FAST).toBe("15s");
    });

    it("should define NORMAL as 1m", () => {
      expect(DefaultIntervals.NORMAL).toBe("1m");
    });
  });

  describe("RuleCategory enum", () => {
    it("should include host-hardware category", () => {
      expect(RuleCategory.HOST_HARDWARE).toBe("host-hardware");
    });

    it("should include kubernetes category", () => {
      expect(RuleCategory.KUBERNETES).toBe("kubernetes");
    });
  });

  describe("AlertSourceType enum", () => {
    it("should include all expected source types", () => {
      expect(AlertSourceType.PROMETHEUS).toBe("prometheus");
      expect(AlertSourceType.TFO_AGENT).toBe("tfo-agent");
      expect(AlertSourceType.TFO_COLLECTOR).toBe("tfo-collector");
      expect(AlertSourceType.CUSTOM).toBe("custom");
    });
  });

  describe("QueryLanguage enum", () => {
    it("should include all expected query languages", () => {
      expect(QueryLanguage.CONDITION).toBe("condition");
      expect(QueryLanguage.TFQL).toBe("tfql");
      expect(QueryLanguage.PROMQL).toBe("promql");
    });
  });
});
