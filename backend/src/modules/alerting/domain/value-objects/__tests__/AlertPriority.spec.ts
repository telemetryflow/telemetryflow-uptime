import { AlertPriority } from "../AlertPriority";
import { AlertSeverity } from "../AlertCondition";

describe("AlertPriority", () => {
  describe("create()", () => {
    it("should create a priority for each valid P1-P5 level", () => {
      for (const level of ["P1", "P2", "P3", "P4", "P5"] as const) {
        const priority = AlertPriority.create(level);
        expect(priority.toString()).toBe(level);
      }
    });

    it("should throw on invalid priority level", () => {
      expect(() => AlertPriority.create("P0" as never)).toThrow();
      expect(() => AlertPriority.create("P6" as never)).toThrow();
      expect(() => AlertPriority.create("critical" as never)).toThrow();
      expect(() => AlertPriority.create("" as never)).toThrow();
    });

    it("should throw on non-string input", () => {
      expect(() => AlertPriority.create(undefined as never)).toThrow();
      expect(() => AlertPriority.create(3 as never)).toThrow();
    });
  });

  describe("fromString()", () => {
    it("should accept lowercase p1-p5", () => {
      expect(AlertPriority.fromString("p1").toString()).toBe("P1");
      expect(AlertPriority.fromString("p5").toString()).toBe("P5");
    });

    it("should trim surrounding whitespace", () => {
      expect(AlertPriority.fromString("  P2 ").toString()).toBe("P2");
    });

    it("should throw on invalid input", () => {
      expect(() => AlertPriority.fromString("nope")).toThrow();
    });
  });

  describe("fromSeverity()", () => {
    it("should derive P1 from CRITICAL severity", () => {
      expect(AlertPriority.fromSeverity(AlertSeverity.CRITICAL).toString()).toBe(
        "P1",
      );
    });

    it("should derive P3 from WARNING severity", () => {
      expect(AlertPriority.fromSeverity(AlertSeverity.WARNING).toString()).toBe(
        "P3",
      );
    });

    it("should derive P5 from INFO severity", () => {
      expect(AlertPriority.fromSeverity(AlertSeverity.INFO).toString()).toBe(
        "P5",
      );
    });
  });

  describe("default()", () => {
    it("should default to P3", () => {
      expect(AlertPriority.default().toString()).toBe("P3");
    });
  });

  describe("weight / comparison", () => {
    it("should expose a numeric weight where P1 is highest urgency", () => {
      expect(AlertPriority.create("P1").getWeight()).toBe(5);
      expect(AlertPriority.create("P2").getWeight()).toBe(4);
      expect(AlertPriority.create("P3").getWeight()).toBe(3);
      expect(AlertPriority.create("P4").getWeight()).toBe(2);
      expect(AlertPriority.create("P5").getWeight()).toBe(1);
    });

    it("should compare priorities correctly", () => {
      const p1 = AlertPriority.create("P1");
      const p3 = AlertPriority.create("P3");
      expect(p1.isMoreUrgentThan(p3)).toBe(true);
      expect(p3.isMoreUrgentThan(p1)).toBe(false);
      expect(p1.isMoreUrgentThan(p1)).toBe(false);
    });
  });

  describe("getLabel()", () => {
    it("should return a human-readable label", () => {
      expect(AlertPriority.create("P1").getLabel()).toBe("P1 — Critical");
      expect(AlertPriority.create("P2").getLabel()).toBe("P2 — High");
      expect(AlertPriority.create("P3").getLabel()).toBe("P3 — Medium");
      expect(AlertPriority.create("P4").getLabel()).toBe("P4 — Low");
      expect(AlertPriority.create("P5").getLabel()).toBe("P5 — Informational");
    });
  });

  describe("equals()", () => {
    it("should be equal when same level", () => {
      expect(AlertPriority.create("P2").equals(AlertPriority.create("P2"))).toBe(
        true,
      );
      expect(AlertPriority.create("P2").equals(AlertPriority.create("P3"))).toBe(
        false,
      );
    });
  });

  describe("toJSON()", () => {
    it("should serialize to the level string", () => {
      expect(AlertPriority.create("P2").toJSON()).toBe("P2");
    });
  });
});
