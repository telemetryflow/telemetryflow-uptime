import { ConditionBuilder, ConditionPatterns } from "../condition-builder";

describe("ConditionBuilder", () => {
  describe("build()", () => {
    it("should build a complete condition with all fields set", () => {
      const condition = ConditionBuilder.create()
        .metric("system_cpu_usage_percent")
        .avg()
        .gt(80)
        .duration("5m")
        .build();

      expect(condition.metric).toBe("system_cpu_usage_percent");
      expect(condition.aggregation).toBe("avg");
      expect(condition.operator).toBe("gt");
      expect(condition.threshold).toBe(80);
      expect(condition.duration).toBe("5m");
    });

    it("should throw when metric is missing", () => {
      expect(() =>
        ConditionBuilder.create().avg().gt(80).duration("5m").build(),
      ).toThrow("Condition metric is required");
    });

    it("should throw when operator is missing", () => {
      expect(() =>
        ConditionBuilder.create()
          .metric("cpu")
          .threshold(80)
          .duration("5m")
          .build(),
      ).toThrow("Condition operator is required");
    });

    it("should throw when threshold is missing", () => {
      expect(() =>
        ConditionBuilder.create()
          .metric("cpu")
          .avg()
          .operator("gt")
          .duration("5m")
          .build(),
      ).toThrow("Condition threshold is required");
    });
  });

  describe("fluent operator shorthands", () => {
    it("should set operator to gte via .gte()", () => {
      const condition = ConditionBuilder.create()
        .metric("cpu")
        .gte(90)
        .duration("5m")
        .build();
      expect(condition.operator).toBe("gte");
      expect(condition.threshold).toBe(90);
    });

    it("should set operator to lt via .lt()", () => {
      const condition = ConditionBuilder.create()
        .metric("cpu")
        .lt(20)
        .duration("1m")
        .build();
      expect(condition.operator).toBe("lt");
    });

    it("should set operator to eq via .eq()", () => {
      const condition = ConditionBuilder.create()
        .metric("up")
        .last()
        .eq(0)
        .duration("1m")
        .build();
      expect(condition.operator).toBe("eq");
      expect(condition.threshold).toBe(0);
    });
  });

  describe("fluent aggregation shorthands", () => {
    it("should set aggregation to max via .max()", () => {
      const condition = ConditionBuilder.create()
        .metric("cpu")
        .max()
        .gt(95)
        .duration("1m")
        .build();
      expect(condition.aggregation).toBe("max");
    });

    it("should set aggregation to p99 via .p99()", () => {
      const condition = ConditionBuilder.create()
        .metric("latency")
        .p99()
        .gt(1000)
        .duration("5m")
        .build();
      expect(condition.aggregation).toBe("p99");
    });
  });

  describe("label()", () => {
    it("should add a single label to the condition", () => {
      const condition = ConditionBuilder.create()
        .metric("cpu")
        .avg()
        .gt(80)
        .duration("5m")
        .label("env", "production")
        .build();
      expect(condition.labels).toEqual({ env: "production" });
    });

    it("should merge multiple labels", () => {
      const condition = ConditionBuilder.create()
        .metric("cpu")
        .avg()
        .gt(80)
        .duration("5m")
        .label("env", "production")
        .label("region", "us-east-1")
        .build();
      expect(condition.labels).toEqual({
        env: "production",
        region: "us-east-1",
      });
    });
  });
});

describe("ConditionPatterns", () => {
  it("cpuUsage() should produce a valid CPU condition", () => {
    const condition = ConditionPatterns.cpuUsage(80);
    expect(condition.metric).toBe("system_cpu_usage_percent");
    expect(condition.threshold).toBe(80);
    expect(condition.operator).toBe("gt");
  });

  it("memoryUsage() should produce a memory condition", () => {
    const condition = ConditionPatterns.memoryUsage(90);
    expect(condition.metric).toBe("system_memory_usage_percent");
    expect(condition.threshold).toBe(90);
  });

  it("serviceDown() should check metric equals 0", () => {
    const condition = ConditionPatterns.serviceDown();
    expect(condition.operator).toBe("eq");
    expect(condition.threshold).toBe(0);
  });

  it("sslExpiry() should use lt operator for days", () => {
    const condition = ConditionPatterns.sslExpiry(7);
    expect(condition.operator).toBe("lt");
    expect(condition.threshold).toBe(7);
    expect(condition.metric).toBe("ssl_certificate_expiry_days");
  });

  it("httpErrorRate() should use rate aggregation", () => {
    const condition = ConditionPatterns.httpErrorRate(5);
    expect(condition.aggregation).toBe("rate");
    expect(condition.threshold).toBe(5);
  });
});
