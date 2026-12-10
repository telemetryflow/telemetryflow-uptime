import { Injectable, Inject, Logger } from "@nestjs/common";
import { InsightGeneratorService } from "@/modules/llm/application/services/InsightGenerator.service";
import {
  COST_DATA_REPOSITORY,
  type ICostDataRepository,
} from "../../domain/repositories/ICostDataRepository";

export interface CostOptimizationContext {
  organizationId: string;
  totalMtdCost: number;
  topServices: {
    serviceName: string;
    provider: string;
    totalCostUsd: number;
  }[];
  providerBreakdown: { provider: string; totalCostUsd: number }[];
}

export interface ParsedRecommendation {
  category: string;
  title: string;
  description: string;
  estimatedMonthlySavings: number;
  confidenceScore: number;
  provider?: string;
  affectedResources: Record<string, any>[];
}

@Injectable()
export class LLMCostAnalysisService {
  private readonly logger = new Logger(LLMCostAnalysisService.name);

  constructor(
    private readonly insightGenerator: InsightGeneratorService,
    @Inject(COST_DATA_REPOSITORY)
    private readonly costDataRepo: ICostDataRepository,
  ) {}

  async generateRecommendations(
    context: CostOptimizationContext,
  ): Promise<ParsedRecommendation[]> {
    try {
      const prompt = this.buildPrompt(context);
      const insight = await this.insightGenerator.generateInsight({
        organizationId: context.organizationId,
        userId: "system",
        insightType: "recommendation",
        contextType: "cost-optimization",
        customPrompt: prompt,
      });

      return this.parseRecommendations(insight.insight);
    } catch (err: any) {
      this.logger.error(`LLM cost analysis failed: ${err.message}`);
      return [];
    }
  }

  private buildPrompt(ctx: CostOptimizationContext): string {
    const providerList = ctx.providerBreakdown
      .map((p) => `- ${p.provider}: $${p.totalCostUsd.toFixed(2)}`)
      .join("\n");
    const serviceList = ctx.topServices
      .slice(0, 10)
      .map(
        (s) =>
          `- ${s.serviceName} (${s.provider}): $${s.totalCostUsd.toFixed(2)}`,
      )
      .join("\n");
    return `Analyze cloud costs and generate optimization recommendations.

Total MTD Cost: $${ctx.totalMtdCost.toFixed(2)}

By Provider:
${providerList}

Top Services:
${serviceList}

Generate 5-10 specific, actionable cost optimization recommendations. For each recommendation provide:
- category (rightsizing|commitment|waste|architecture|storage|network|scheduling)
- title (short, specific)
- description (detailed explanation)
- estimatedMonthlySavings (USD number)
- confidenceScore (0.0-1.0)
- provider (if provider-specific)

Respond in JSON array format.`;
  }

  private parseRecommendations(content: string): ParsedRecommendation[] {
    try {
      const match = content.match(/\[[\s\S]*\]/);
      if (!match) return [];
      const parsed = JSON.parse(match[0]);
      return Array.isArray(parsed)
        ? parsed.map((r: any) => ({
            category: r.category ?? "waste",
            title: r.title ?? "Optimization Opportunity",
            description: r.description ?? "",
            estimatedMonthlySavings: Number(r.estimatedMonthlySavings ?? 0),
            confidenceScore: Math.min(
              1,
              Math.max(0, Number(r.confidenceScore ?? 0.7)),
            ),
            provider: r.provider,
            affectedResources: r.affectedResources ?? [],
          }))
        : [];
    } catch {
      return [];
    }
  }
}
