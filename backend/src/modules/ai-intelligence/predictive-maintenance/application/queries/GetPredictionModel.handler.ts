import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import { GetPredictionModelQuery } from "./GetPredictionModel.query";
import { PREDICTION_MODEL_REPOSITORY } from "../../domain/repositories/IPredictionModelRepository";
import type { IPredictionModelRepository } from "../../domain/repositories/IPredictionModelRepository";

@QueryHandler(GetPredictionModelQuery)
export class GetPredictionModelHandler implements IQueryHandler<GetPredictionModelQuery> {
  constructor(
    @Inject(PREDICTION_MODEL_REPOSITORY)
    private readonly modelRepo: IPredictionModelRepository,
  ) {}

  async execute(query: GetPredictionModelQuery) {
    const model = await this.modelRepo.findById(query.id, query.organizationId);
    if (!model) throw new NotFoundException(`PredictionModel ${query.id} not found`);
    return model.toProps();
  }
}
