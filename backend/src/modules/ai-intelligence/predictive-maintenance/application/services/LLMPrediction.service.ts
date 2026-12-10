import { Injectable, Logger, Optional } from "@nestjs/common";
import type { Prediction } from "../../domain/entities/Prediction";
import type { PredictionModel } from "../../domain/aggregates/PredictionModel";

export interface InsightGeneratorService {
  generateRootCauseAnalysis(context: Record<string, unknown>): Promise<string>;
}

export const INSIGHT_GENERATOR_SERVICE = "INSIGHT_GENERATOR_SERVICE";

@Injectable()
export class LLMPredictionService {
  private readonly logger = new Logger(LLMPredictionService.name);

  constructor(
    @Optional()
    private readonly insightGenerator?: InsightGeneratorService,
  ) {}

  async summarizePrediction(
    prediction: Prediction,
    model: PredictionModel,
  ): Promise<string> {
    if (!this.insightGenerator) {
      return this.buildDefaultSummary(prediction, model);
    }

    try {
      const context = {
        contextType: "predictive-maintenance",
        prediction: {
          resourceType: prediction.resourceType,
          resourceIdentifier: prediction.resourceIdentifier,
          algorithm: prediction.props.algorithm,
          horizon: prediction.horizon,
          predictedValue: prediction.props.predictedValue,
          failureProbability: prediction.failureProbability,
          timeToFailureSeconds: prediction.props.timeToFailureSeconds,
          healthScore: prediction.healthScore,
          healthStatus: prediction.healthStatus,
          rSquared: prediction.props.rSquared,
          timestamp: prediction.timestamp,
        },
        model: {
          name: model.name,
          resourceType: model.resourceType,
          algorithm: model.algorithm,
          alertThreshold: model.alertThreshold,
        },
      };

      return await this.insightGenerator.generateRootCauseAnalysis(context);
    } catch (error) {
      this.logger.warn(`LLM prediction summary failed: ${error instanceof Error ? error.message : String(error)}`);
      return this.buildDefaultSummary(prediction, model);
    }
  }

  private buildDefaultSummary(prediction: Prediction, model: PredictionModel): string {
    const prob = (prediction.failureProbability * 100).toFixed(1);
    const ttf = prediction.props.timeToFailureSeconds
      ? ` Time to failure: ${Math.round(prediction.props.timeToFailureSeconds / 3600)}h.`
      : "";
    return [
      `Predictive maintenance analysis for ${prediction.resourceType} resource "${prediction.resourceIdentifier}".`,
      `Model: ${model.name} (${model.algorithm}).`,
      `Failure probability within ${prediction.horizon}: ${prob}%.${ttf}`,
      `Health score: ${prediction.healthScore}/100 (${prediction.healthStatus}).`,
      `Recommend proactive investigation and capacity planning.`,
    ].join(" ");
  }
}
