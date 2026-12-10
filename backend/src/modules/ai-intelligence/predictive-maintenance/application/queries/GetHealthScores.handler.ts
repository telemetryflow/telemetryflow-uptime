import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Inject } from "@nestjs/common";
import { GetHealthScoresQuery } from "./GetHealthScores.query";
import { PREDICTION_REPOSITORY } from "../../domain/repositories/IPredictionRepository";
import type { IPredictionRepository } from "../../domain/repositories/IPredictionRepository";

@QueryHandler(GetHealthScoresQuery)
export class GetHealthScoresHandler implements IQueryHandler<GetHealthScoresQuery> {
  constructor(
    @Inject(PREDICTION_REPOSITORY)
    private readonly predictionRepo: IPredictionRepository,
  ) {}

  async execute(query: GetHealthScoresQuery) {
    return this.predictionRepo.getHealthScores(
      query.organizationId,
      query.resourceType,
      query.from,
      query.to,
    );
  }
}
