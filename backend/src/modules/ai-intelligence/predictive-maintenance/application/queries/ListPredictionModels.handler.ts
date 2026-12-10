import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Inject } from "@nestjs/common";
import { ListPredictionModelsQuery } from "./ListPredictionModels.query";
import { PREDICTION_MODEL_REPOSITORY } from "../../domain/repositories/IPredictionModelRepository";
import type { IPredictionModelRepository } from "../../domain/repositories/IPredictionModelRepository";

@QueryHandler(ListPredictionModelsQuery)
export class ListPredictionModelsHandler implements IQueryHandler<ListPredictionModelsQuery> {
  constructor(
    @Inject(PREDICTION_MODEL_REPOSITORY)
    private readonly modelRepo: IPredictionModelRepository,
  ) {}

  async execute(query: ListPredictionModelsQuery) {
    const { items, total } = await this.modelRepo.findAll(
      query.organizationId,
      query.page ?? 1,
      query.pageSize ?? 20,
      query.search,
      query.resourceType,
    );
    return {
      data: items.map((m) => m.toProps()),
      total,
      page: query.page ?? 1,
      pageSize: query.pageSize ?? 20,
    };
  }
}
