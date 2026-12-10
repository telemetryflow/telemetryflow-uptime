import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Inject } from "@nestjs/common";
import { ListPredictionsQuery } from "./ListPredictions.query";
import { PREDICTION_REPOSITORY } from "../../domain/repositories/IPredictionRepository";
import type { IPredictionRepository } from "../../domain/repositories/IPredictionRepository";

@QueryHandler(ListPredictionsQuery)
export class ListPredictionsHandler implements IQueryHandler<ListPredictionsQuery> {
  constructor(
    @Inject(PREDICTION_REPOSITORY)
    private readonly predictionRepo: IPredictionRepository,
  ) {}

  async execute(query: ListPredictionsQuery) {
    const { items, total } = await this.predictionRepo.findMany(
      query.organizationId,
      query.page ?? 1,
      query.pageSize ?? 20,
      query.resourceType,
      query.horizon,
      query.from,
      query.to,
    );
    return {
      data: items.map((p) => p.props),
      total,
      page: query.page ?? 1,
      pageSize: query.pageSize ?? 20,
    };
  }
}
