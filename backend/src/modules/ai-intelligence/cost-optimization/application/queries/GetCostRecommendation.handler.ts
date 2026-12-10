import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import { GetCostRecommendationQuery } from "./GetCostRecommendation.query";
import {
  COST_RECOMMENDATION_REPOSITORY,
  type ICostRecommendationRepository,
} from "../../domain/repositories/ICostRecommendationRepository";

@QueryHandler(GetCostRecommendationQuery)
export class GetCostRecommendationHandler implements IQueryHandler<GetCostRecommendationQuery> {
  constructor(
    @Inject(COST_RECOMMENDATION_REPOSITORY)
    private readonly repo: ICostRecommendationRepository,
  ) {}

  async execute(q: GetCostRecommendationQuery) {
    const rec = await this.repo.findById(q.id, q.organizationId);
    if (!rec) throw new NotFoundException("Cost recommendation not found");
    return rec;
  }
}
