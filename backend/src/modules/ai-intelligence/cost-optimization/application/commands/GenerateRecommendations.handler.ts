import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Inject } from "@nestjs/common";
import { randomUUID } from "crypto";
import { GenerateRecommendationsCommand } from "./GenerateRecommendations.command";
import { LLMCostAnalysisService } from "../services/LLMCostAnalysis.service";
import { CostRecommendation } from "../../domain/entities/CostRecommendation";
import { COST_RECOMMENDATION_REPOSITORY, type ICostRecommendationRepository } from "../../domain/repositories/ICostRecommendationRepository";
import { COST_DATA_REPOSITORY, type ICostDataRepository } from "../../domain/repositories/ICostDataRepository";

@CommandHandler(GenerateRecommendationsCommand)
export class GenerateRecommendationsHandler implements ICommandHandler<GenerateRecommendationsCommand> {
  constructor(
    private readonly llmService: LLMCostAnalysisService,
    @Inject(COST_RECOMMENDATION_REPOSITORY) private readonly recRepo: ICostRecommendationRepository,
    @Inject(COST_DATA_REPOSITORY) private readonly costDataRepo: ICostDataRepository,
  ) {}

  async execute(cmd: GenerateRecommendationsCommand): Promise<CostRecommendation[]> {
    const to = new Date();
    const from = new Date();
    from.setDate(from.getDate() - 30);
    const filter = { organizationId: cmd.organizationId, from, to };

    const [topServices, providerBreakdown, totalCostUsd] = await Promise.all([
      this.costDataRepo.queryTopServices(filter, 15),
      this.costDataRepo.queryByProvider(filter),
      this.costDataRepo.queryCurrentSpend(filter),
    ]);

    const recommendations = await this.llmService.generateRecommendations({
      organizationId: cmd.organizationId,
      totalMtdCost: totalCostUsd,
      topServices,
      providerBreakdown,
    });

    const saved = await Promise.all(
      recommendations.map((r) =>
        this.recRepo.save(
          new CostRecommendation({
            id: randomUUID(),
            organizationId: cmd.organizationId,
            category: r.category,
            title: r.title,
            description: r.description,
            estimatedMonthlySavings: r.estimatedMonthlySavings,
            confidenceScore: r.confidenceScore,
            provider: r.provider,
            affectedResources: r.affectedResources,
            status: "open",
          }),
        ),
      ),
    );
    return saved;
  }
}
