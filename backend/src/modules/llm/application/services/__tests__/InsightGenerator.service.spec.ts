import { InsightGeneratorService } from "../InsightGenerator.service";
import { PromptBuilderService } from "../PromptBuilder.service";
import { ContextCollectorService } from "../ContextCollector.service";
import type { TelemetryContext } from "../PromptBuilder.service";
import type { ContextType } from "../../../domain/aggregates/Conversation";

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeProvider(overrides: Partial<ReturnType<typeof buildProvider>> = {}) {
  return buildProvider(overrides);
}

function buildProvider(overrides: Record<string, unknown> = {}) {
  return {
    getId: jest.fn().mockReturnValue("prov-abc"),
    getOrganizationId: jest.fn().mockReturnValue("org-1"),
    getProviderType: jest
      .fn()
      .mockReturnValue({ toString: () => "anthropic", getValue: () => "anthropic" }),
    getBaseUrl: jest.fn().mockReturnValue("https://api.anthropic.com"),
    getModelId: jest.fn().mockReturnValue("claude-sonnet-4-6"),
    getModelConfig: jest.fn().mockReturnValue({
      getTemperature: () => 0.7,
      getMaxTokens: () => 2048,
      getTopP: () => 0.9,
      getSamplingMode: () => "auto",
    }),
    getEncryptedApiKey: jest.fn().mockReturnValue({ getValue: () => "enc-key" }),
    recordUsage: jest.fn(),
    ...overrides,
  };
}

function makeMockAdapter() {
  return {
    chat: jest.fn().mockResolvedValue({
      content: "This is the AI-generated insight.",
      model: "claude-sonnet-4-6",
      tokensUsed: { prompt: 100, completion: 200, total: 300 },
    }),
    chatStream: jest.fn(),
  };
}

function makeMockContext(type: ContextType = "metrics"): TelemetryContext {
  return {
    type,
    timeRange: {
      from: new Date("2026-01-01T00:00:00Z"),
      to: new Date("2026-01-01T01:00:00Z"),
    },
    summary: "5 metric series detected.",
    data: {},
  };
}

function makeServices(providerOverrides = {}, adapterOverrides = {}) {
  const provider = makeProvider(providerOverrides);

  const providerRepository = {
    findById: jest.fn().mockResolvedValue(provider),
    findDefaultByOrganization: jest.fn().mockResolvedValue(provider),
    save: jest.fn().mockResolvedValue(undefined),
  };

  const adapter = { ...makeMockAdapter(), ...adapterOverrides };
  const adapterFactory = {
    getAdapter: jest.fn().mockReturnValue(adapter),
  };

  const promptBuilder = new PromptBuilderService();

  const contextCollector = {
    collectContext: jest.fn().mockResolvedValue(makeMockContext()),
  } as unknown as ContextCollectorService;

  return { providerRepository, adapterFactory, promptBuilder, contextCollector, adapter, provider };
}

// ─────────────────────────────────────────────────────────────────────────────

describe("InsightGeneratorService", () => {
  describe("generateInsight", () => {
    it("should return an InsightResult with expected fields", async () => {
      // Arrange
      const { providerRepository, adapterFactory, promptBuilder, contextCollector } =
        makeServices();

      const service = new InsightGeneratorService(
        providerRepository as any,
        adapterFactory as any,
        promptBuilder,
        contextCollector,
        { decrypt: (v: string) => v } as any,
      );

      // Act
      const result = await service.generateInsight({
        organizationId: "org-1",
        userId: "user-1",
        insightType: "summary",
        contextType: "metrics",
      });

      // Assert
      expect(result.insight).toBe("This is the AI-generated insight.");
      expect(result.insightType).toBe("summary");
      expect(result.contextType).toBe("metrics");
      expect(result.providerId).toBe("prov-abc");
      expect(result.model).toBe("claude-sonnet-4-6");
      expect(result.tokensUsed.total).toBe(300);
      expect(result.latencyMs).toBeGreaterThanOrEqual(0);
      expect(result.generatedAt).toBeInstanceOf(Date);
    });

    it("should call contextCollector.collectContext with correct options", async () => {
      const { providerRepository, adapterFactory, promptBuilder, contextCollector } =
        makeServices();
      const service = new InsightGeneratorService(
        providerRepository as any,
        adapterFactory as any,
        promptBuilder,
        contextCollector,
        { decrypt: (v: string) => v } as any,
      );

      await service.generateInsight({
        organizationId: "org-1",
        userId: "user-1",
        insightType: "prediction",
        contextType: "logs",
        contextId: "service-api",
      });

      expect((contextCollector.collectContext as jest.Mock)).toHaveBeenCalledWith(
        expect.objectContaining({
          organizationId: "org-1",
          contextType: "logs",
          contextId: "service-api",
        }),
      );
    });

    it("should use the specified providerId when given", async () => {
      const { providerRepository, adapterFactory, promptBuilder, contextCollector } =
        makeServices();
      const service = new InsightGeneratorService(
        providerRepository as any,
        adapterFactory as any,
        promptBuilder,
        contextCollector,
        { decrypt: (v: string) => v } as any,
      );

      await service.generateInsight({
        organizationId: "org-1",
        userId: "user-1",
        insightType: "summary",
        contextType: "metrics",
        providerId: "specific-prov-id",
      });

      expect(providerRepository.findById).toHaveBeenCalledWith("specific-prov-id");
      expect(providerRepository.findDefaultByOrganization).not.toHaveBeenCalled();
    });

    it("refuses a provider owned by another organization", async () => {
      const { providerRepository, adapterFactory, promptBuilder, contextCollector, adapter } =
        makeServices({ getOrganizationId: jest.fn().mockReturnValue("org-2") });
      const service = new InsightGeneratorService(
        providerRepository as any,
        adapterFactory as any,
        promptBuilder,
        contextCollector,
        { decrypt: (v: string) => v } as any,
      );
      const options = {
        organizationId: "org-1",
        userId: "user-1",
        insightType: "summary" as const,
        contextType: "metrics" as const,
        providerId: "their-provider",
      };

      await expect(service.generateInsight(options)).rejects.toThrow("No LLM provider configured");
      await expect(
        (async () => {
          for await (const _ of service.generateInsightStream(options)) void _;
        })(),
      ).rejects.toThrow("No LLM provider configured");
      expect(adapter.chat).not.toHaveBeenCalled();
      expect(adapter.chatStream).not.toHaveBeenCalled();
    });

    it("should use the default provider when providerId is not given", async () => {
      const { providerRepository, adapterFactory, promptBuilder, contextCollector } =
        makeServices();
      const service = new InsightGeneratorService(
        providerRepository as any,
        adapterFactory as any,
        promptBuilder,
        contextCollector,
        { decrypt: (v: string) => v } as any,
      );

      await service.generateInsight({
        organizationId: "org-1",
        userId: "user-1",
        insightType: "summary",
        contextType: "metrics",
      });

      expect(providerRepository.findDefaultByOrganization).toHaveBeenCalledWith("org-1");
    });

    it("should throw when no LLM provider is found", async () => {
      const { adapterFactory, promptBuilder, contextCollector } = makeServices();
      const emptyRepo = {
        findById: jest.fn().mockResolvedValue(null),
        findDefaultByOrganization: jest.fn().mockResolvedValue(null),
        save: jest.fn(),
      };

      const service = new InsightGeneratorService(
        emptyRepo as any,
        adapterFactory as any,
        promptBuilder,
        contextCollector,
        { decrypt: (v: string) => v } as any,
      );

      await expect(
        service.generateInsight({
          organizationId: "org-1",
          userId: "user-1",
          insightType: "summary",
          contextType: "metrics",
        }),
      ).rejects.toThrow("No LLM provider configured");
    });

    it("should call provider.recordUsage after successful generation", async () => {
      const { providerRepository, adapterFactory, promptBuilder, contextCollector, provider } =
        makeServices();
      const service = new InsightGeneratorService(
        providerRepository as any,
        adapterFactory as any,
        promptBuilder,
        contextCollector,
        { decrypt: (v: string) => v } as any,
      );

      await service.generateInsight({
        organizationId: "org-1",
        userId: "user-1",
        insightType: "analysis",
        contextType: "traces",
      });

      expect(provider.recordUsage).toHaveBeenCalledTimes(1);
      expect(providerRepository.save).toHaveBeenCalledWith(provider);
    });
  });

  describe("generateQuickSummary", () => {
    it("should return the insight string directly", async () => {
      const { providerRepository, adapterFactory, promptBuilder, contextCollector } =
        makeServices();
      const service = new InsightGeneratorService(
        providerRepository as any,
        adapterFactory as any,
        promptBuilder,
        contextCollector,
        { decrypt: (v: string) => v } as any,
      );

      const summary = await service.generateQuickSummary("org-1", "logs");

      expect(summary).toBe("This is the AI-generated insight.");
    });
  });

  describe("generateChronology", () => {
    it("should delegate to generateInsight with insightType=chronology", async () => {
      const { providerRepository, adapterFactory, promptBuilder, contextCollector } =
        makeServices();
      const service = new InsightGeneratorService(
        providerRepository as any,
        adapterFactory as any,
        promptBuilder,
        contextCollector,
        { decrypt: (v: string) => v } as any,
      );

      const result = await service.generateChronology("org-1", "user-1", "alerts", {
        from: new Date("2026-01-01"),
        to: new Date("2026-01-02"),
      });

      expect(result.insightType).toBe("chronology");
      expect(result.contextType).toBe("alerts");
    });
  });

  describe("generateRootCauseAnalysis", () => {
    it("should produce a result with insightType=root-cause", async () => {
      const { providerRepository, adapterFactory, promptBuilder, contextCollector } =
        makeServices();
      const service = new InsightGeneratorService(
        providerRepository as any,
        adapterFactory as any,
        promptBuilder,
        contextCollector,
        { decrypt: (v: string) => v } as any,
      );

      const result = await service.generateRootCauseAnalysis(
        "org-1",
        "user-1",
        "traces",
        "trace-id-xyz",
      );

      expect(result.insightType).toBe("root-cause");
    });
  });

  describe("generatePrediction", () => {
    it("should produce a result with insightType=prediction", async () => {
      const { providerRepository, adapterFactory, promptBuilder, contextCollector } =
        makeServices();
      const service = new InsightGeneratorService(
        providerRepository as any,
        adapterFactory as any,
        promptBuilder,
        contextCollector,
        { decrypt: (v: string) => v } as any,
      );

      const result = await service.generatePrediction("org-1", "user-1", "kubernetes-pods");

      expect(result.insightType).toBe("prediction");
    });
  });

  describe("generateRecommendations", () => {
    it("should produce a result with insightType=recommendation", async () => {
      const { providerRepository, adapterFactory, promptBuilder, contextCollector } =
        makeServices();
      const service = new InsightGeneratorService(
        providerRepository as any,
        adapterFactory as any,
        promptBuilder,
        contextCollector,
        { decrypt: (v: string) => v } as any,
      );

      const result = await service.generateRecommendations(
        "org-1",
        "user-1",
        "metrics",
      );

      expect(result.insightType).toBe("recommendation");
    });
  });
});
