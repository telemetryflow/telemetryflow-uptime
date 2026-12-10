import type { PredictionModel } from "../aggregates/PredictionModel";

export const PREDICTION_MODEL_REPOSITORY = "PREDICTION_MODEL_REPOSITORY";

export interface IPredictionModelRepository {
  findById(id: string, organizationId: string): Promise<PredictionModel | null>;
  findAll(
    organizationId: string,
    page?: number,
    pageSize?: number,
    search?: string,
    resourceType?: string,
  ): Promise<{ items: PredictionModel[]; total: number }>;
  findEnabled(organizationId?: string): Promise<PredictionModel[]>;
  save(model: PredictionModel): Promise<PredictionModel>;
  update(model: PredictionModel): Promise<PredictionModel>;
  delete(id: string, organizationId: string): Promise<void>;
}
