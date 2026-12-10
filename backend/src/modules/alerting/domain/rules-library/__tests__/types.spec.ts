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
    it("defines availability thresholds", () => {
      expect(DefaultThresholds.AVAILABILITY_WARNING_PERCENT).toBe(99.9);
      expect(DefaultThresholds.AVAILABILITY_CRITICAL_PERCENT).toBe(99);
    });

    it("defines response-time thresholds", () => {
      expect(DefaultThresholds.RESPONSE_TIME_WARNING_MS).toBe(1000);
      expect(DefaultThresholds.RESPONSE_TIME_CRITICAL_MS).toBe(3000);
    });

    it("defines SSL expiry thresholds", () => {
      expect(DefaultThresholds.SSL_EXPIRY_WARNING_DAYS).toBe(30);
      expect(DefaultThresholds.SSL_EXPIRY_CRITICAL_DAYS).toBe(7);
    });
  });

  describe("DefaultDurations / DefaultIntervals", () => {
    it("exposes duration constants", () => {
      expect(DefaultDurations.SHORT).toBe("1m");
      expect(DefaultDurations.MEDIUM).toBe("5m");
    });

    it("exposes interval constants", () => {
      expect(DefaultIntervals.NORMAL).toBe("1m");
    });
  });

  describe("enums", () => {
    it("scopes categories to uptime, ssl-tls and status-page", () => {
      expect(Object.values(RuleCategory).sort()).toEqual([
        "ssl-tls",
        "status-page",
        "uptime",
      ]);
    });

    it("scopes sources to uptime, status-page and custom", () => {
      expect(Object.values(AlertSourceType).sort()).toEqual([
        "custom",
        "status-page",
        "uptime",
      ]);
    });

    it("only supports condition-based queries", () => {
      expect(Object.values(QueryLanguage)).toEqual(["condition"]);
    });
  });
});
