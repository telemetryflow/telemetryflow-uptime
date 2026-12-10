import { PromptBuilderService, TelemetryContext } from "../PromptBuilder.service";
import type { ContextType } from "../../../domain/aggregates/Conversation";

function makeContext(
  type: ContextType = "metrics",
  summary = "5 metric series across 2 services.",
  data: unknown = { metrics: [] },
): TelemetryContext {
  return {
    type,
    timeRange: {
      from: new Date("2026-01-01T00:00:00Z"),
      to: new Date("2026-01-01T01:00:00Z"),
    },
    summary,
    data,
  };
}

describe("PromptBuilderService", () => {
  let service: PromptBuilderService;

  beforeEach(() => {
    service = new PromptBuilderService();
  });

  describe("buildSystemPrompt", () => {
    it("should return a string containing the context-specific role", () => {
      const prompt = service.buildSystemPrompt("metrics");

      expect(typeof prompt).toBe("string");
      expect(prompt.length).toBeGreaterThan(0);
      expect(prompt).toContain("metrics");
    });

    it("should include the IMPORTANT INSTRUCTIONS block", () => {
      const prompt = service.buildSystemPrompt("logs");

      expect(prompt).toContain("IMPORTANT INSTRUCTIONS");
      expect(prompt).toContain("LIVE DATA");
    });

    it("should fall back to dashboard prompt for unknown context type", () => {
      const known = service.buildSystemPrompt("dashboard");
      const unknown = service.buildSystemPrompt(
        "unknown-context" as ContextType,
      );

      // Both should contain the dashboard role description
      expect(unknown).toContain("dashboard");
      expect(unknown).toBe(known);
    });

    it("should append customPrompt when provided", () => {
      const prompt = service.buildSystemPrompt(
        "traces",
        "Only focus on latency.",
      );

      expect(prompt).toContain("Only focus on latency.");
    });

    it("should not include 'Additional instructions' section when customPrompt is absent", () => {
      const prompt = service.buildSystemPrompt("traces");

      expect(prompt).not.toContain("Additional instructions:");
    });

    it("should have a distinct prompt for each major context type", () => {
      const metricsPrompt = service.buildSystemPrompt("metrics");
      const logsPrompt = service.buildSystemPrompt("logs");
      const tracesPrompt = service.buildSystemPrompt("traces");

      expect(metricsPrompt).not.toBe(logsPrompt);
      expect(logsPrompt).not.toBe(tracesPrompt);
    });
  });

  describe("buildContextPrompt", () => {
    it("should include context type in the output", () => {
      const context = makeContext("traces", "10 spans analyzed.");
      const prompt = service.buildContextPrompt(context);

      expect(prompt).toContain("traces");
    });

    it("should include the summary", () => {
      const context = makeContext("logs", "500 ERROR logs detected.");
      const prompt = service.buildContextPrompt(context);

      expect(prompt).toContain("500 ERROR logs detected.");
    });

    it("should include formatted time range", () => {
      const context = makeContext();
      const prompt = service.buildContextPrompt(context);

      expect(prompt).toContain("2026-01-01T00:00:00.000Z");
      expect(prompt).toContain("2026-01-01T01:00:00.000Z");
    });

    it("should include serialised data as JSON", () => {
      const data = { metrics: [{ name: "cpu.usage", value: 85 }] };
      const context = makeContext("metrics", "Summary", data);
      const prompt = service.buildContextPrompt(context);

      expect(prompt).toContain("cpu.usage");
    });

    it("should truncate large data payloads at 10000 chars", () => {
      const bigData = { blob: "x".repeat(15000) };
      const context = makeContext("metrics", "Large", bigData);
      const prompt = service.buildContextPrompt(context);

      // The data section should end with '...' indicating truncation
      expect(prompt).toContain("...");
      // Total prompt should be well under 20000 chars
      expect(prompt.length).toBeLessThan(15000);
    });
  });

  describe("buildInsightPrompt", () => {
    it("should return a prompt containing the insight type instructions", () => {
      const context = makeContext();
      const prompt = service.buildInsightPrompt("chronology", context);

      expect(prompt).toContain("Timeline");
      expect(prompt).toContain("## Task");
    });

    it("should include the context prompt section", () => {
      const context = makeContext("alerts", "3 firing alerts.");
      const prompt = service.buildInsightPrompt("recommendation", context);

      expect(prompt).toContain("3 firing alerts.");
    });

    it("should tailor content to the 'root-cause' type", () => {
      const context = makeContext("traces");
      const prompt = service.buildInsightPrompt("root-cause", context);

      expect(prompt).toContain("root cause");
    });

    it("should tailor content to the 'prediction' type", () => {
      const context = makeContext();
      const prompt = service.buildInsightPrompt("prediction", context);

      expect(prompt).toContain("predict");
    });
  });

  describe("getAvailableContextTypes", () => {
    it("should return an array of ContextType strings", () => {
      const types = service.getAvailableContextTypes();

      expect(Array.isArray(types)).toBe(true);
      expect(types.length).toBeGreaterThan(10);
    });

    it("should include all core telemetry context types", () => {
      const types = service.getAvailableContextTypes();

      expect(types).toContain("metrics");
      expect(types).toContain("logs");
      expect(types).toContain("traces");
      expect(types).toContain("alerts");
    });

    it("should include kubernetes context types", () => {
      const types = service.getAvailableContextTypes();

      expect(types).toContain("kubernetes-overview");
      expect(types).toContain("kubernetes-pods");
    });
  });
});
