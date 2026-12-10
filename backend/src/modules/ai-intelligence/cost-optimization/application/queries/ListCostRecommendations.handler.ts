import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Inject } from "@nestjs/common";
import { ListCostRecommendationsQuery } from "./ListCostRecommendations.query";
import {
  COST_RECOMMENDATION_REPOSITORY,
  type ICostRecommendationRepository,
} from "../../domain/repositories/ICostRecommendationRepository";

@QueryHandler(ListCostRecommendationsQuery)
export class ListCostRecommendationsHandler implements IQueryHandler<ListCostRecommendationsQuery> {
  constructor(
    @Inject(COST_RECOMMENDATION_REPOSITORY)
    private readonly repo: ICostRecommendationRepository,
  ) {}

  async execute(q: ListCostRecommendationsQuery) {
    return this.repo.findAll(
      q.organizationId,
      q.page,
      q.pageSize,
      q.category,
      q.provider,
      q.status,
    );
  }
}
