import type { CostRecommendation } from "../entities/CostRecommendation";

export const COST_RECOMMENDATION_REPOSITORY = Symbol(
  "COST_RECOMMENDATION_REPOSITORY",
);

export interface ICostRecommendationRepository {
  findById(
    id: string,
    organizationId: string,
  ): Promise<CostRecommendation | null>;
  findAll(
    organizationId: string,
    page?: number,
    pageSize?: number,
    category?: string,
    provider?: string,
    status?: string,
  ): Promise<{ items: CostRecommendation[]; total: number }>;
  save(recommendation: CostRecommendation): Promise<CostRecommendation>;
  update(recommendation: CostRecommendation): Promise<CostRecommendation>;
  delete(id: string, organizationId: string): Promise<void>;
}
