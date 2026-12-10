import type { Prediction, PredictionProps } from "../entities/Prediction";

export const PREDICTION_REPOSITORY = "PREDICTION_REPOSITORY";

export interface PredictionTimelinePoint {
  bucket: string;
  avgFailureProbability: number;
  avgHealthScore: number;
  count: number;
}

export interface HealthScoreResult {
  resourceType: string;
  resourceIdentifier: string;
  avgHealthScore: number;
  minHealthScore: number;
  maxHealthScore: number;
  predictionCount: number;
  hour: string;
}

export interface IPredictionRepository {
  insert(prediction: PredictionProps): Promise<void>;
  insertBatch(predictions: PredictionProps[]): Promise<void>;
  findMany(
    organizationId: string,
    page?: number,
    pageSize?: number,
    resourceType?: string,
    horizon?: string,
    from?: Date,
    to?: Date,
  ): Promise<{ items: Prediction[]; total: number }>;
  getTimeline(
    organizationId: string,
    resourceType?: string,
    from?: Date,
    to?: Date,
    step?: string,
  ): Promise<PredictionTimelinePoint[]>;
  getHealthScores(
    organizationId: string,
    resourceType?: string,
    from?: Date,
    to?: Date,
  ): Promise<HealthScoreResult[]>;
}
