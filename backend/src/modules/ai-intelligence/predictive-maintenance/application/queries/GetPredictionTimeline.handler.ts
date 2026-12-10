import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Inject } from "@nestjs/common";
import { GetPredictionTimelineQuery } from "./GetPredictionTimeline.query";
import { PREDICTION_REPOSITORY } from "../../domain/repositories/IPredictionRepository";
import type { IPredictionRepository } from "../../domain/repositories/IPredictionRepository";

@QueryHandler(GetPredictionTimelineQuery)
export class GetPredictionTimelineHandler implements IQueryHandler<GetPredictionTimelineQuery> {
  constructor(
    @Inject(PREDICTION_REPOSITORY)
    private readonly predictionRepo: IPredictionRepository,
  ) {}

  async execute(query: GetPredictionTimelineQuery) {
    return this.predictionRepo.getTimeline(
      query.organizationId,
      query.resourceType,
      query.from,
      query.to,
      query.step,
    );
  }
}
