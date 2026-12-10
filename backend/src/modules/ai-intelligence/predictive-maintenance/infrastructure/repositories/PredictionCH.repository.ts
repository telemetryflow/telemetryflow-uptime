import { Injectable, Logger } from "@nestjs/common";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import type {
  IPredictionRepository,
  PredictionTimelinePoint,
  HealthScoreResult,
} from "../../domain/repositories/IPredictionRepository";
import { Prediction, type PredictionProps } from "../../domain/entities/Prediction";

@Injectable()
export class PredictionCHRepository implements IPredictionRepository {
  private readonly logger = new Logger(PredictionCHRepository.name);
  private readonly db = process.env.CLICKHOUSE_DB || "telemetryflow_db";

  constructor(private readonly clickhouse: ClickHouseService) {}

  private get client() {
    return this.clickhouse.getClient();
  }

  async insert(prediction: PredictionProps): Promise<void> {
    await this.insertBatch([prediction]);
  }

  async insertBatch(predictions: PredictionProps[]): Promise<void> {
    if (!predictions.length) return;
    await this.client.insert({
      table: `${this.db}.predictions`,
      values: predictions.map((p) => ({
        organization_id: p.organizationId,
        workspace_id: p.workspaceId ?? null,
        prediction_model_id: p.predictionModelId,
        resource_type: p.resourceType,
        resource_identifier: p.resourceIdentifier,
        algorithm: p.algorithm,
        horizon: p.horizon,
        predicted_value: p.predictedValue,
        failure_probability: p.failureProbability,
        time_to_failure_seconds: p.timeToFailureSeconds ?? null,
        confidence_upper: p.confidenceUpper,
        confidence_lower: p.confidenceLower,
        r_squared: p.rSquared,
        health_score: p.healthScore,
        health_status: p.healthStatus,
        labels: p.labels ?? {},
        timestamp: p.timestamp.toISOString().replace("T", " ").substring(0, 19),
      })),
      format: "JSONEachRow",
    });
  }

  async findMany(
    organizationId: string,
    page = 1,
    pageSize = 20,
    resourceType?: string,
    horizon?: string,
    from?: Date,
    to?: Date,
  ): Promise<{ items: Prediction[]; total: number }> {
    const offset = (page - 1) * pageSize;
    const where: string[] = ["organization_id = {orgId:String}"];
    const params: Record<string, string | number> = {
      orgId: organizationId,
      __limit: pageSize,
      __offset: offset,
    };
    if (resourceType) {
      where.push("resource_type = {resourceType:String}");
      params.resourceType = resourceType;
    }
    if (horizon) {
      where.push("horizon = {horizon:String}");
      params.horizon = horizon;
    }
    if (from) {
      where.push("timestamp >= parseDateTime64BestEffort({from:String}, 3)");
      params.from = from.toISOString();
    }
    if (to) {
      where.push("timestamp <= parseDateTime64BestEffort({to:String}, 3)");
      params.to = to.toISOString();
    }
    const whereSql = `WHERE ${where.join(" AND ")}`;

    const [dataResult, countResult] = await Promise.all([
      this.client.query({
        query: `SELECT * FROM ${this.db}.predictions ${whereSql} ORDER BY timestamp DESC LIMIT {__limit:UInt32} OFFSET {__offset:UInt32}`,
        query_params: params,
        format: "JSONEachRow",
      }),
      this.client.query({
        query: `SELECT count() AS total FROM ${this.db}.predictions ${whereSql}`,
        query_params: params,
        format: "JSONEachRow",
      }),
    ]);

    const rows = await dataResult.json<Record<string, unknown>>();
    const countRow = (await countResult.json<{ total: number }>())[0];

    return {
      items: rows.map((r) => this.rowToPrediction(r)),
      total: Number(countRow?.total ?? 0),
    };
  }

  async getTimeline(
    organizationId: string,
    resourceType?: string,
    from?: Date,
    to?: Date,
    _step = "1h",
  ): Promise<PredictionTimelinePoint[]> {
    const where: string[] = ["organization_id = {orgId:String}"];
    const params: Record<string, string> = { orgId: organizationId };
    if (resourceType) {
      where.push("resource_type = {resourceType:String}");
      params.resourceType = resourceType;
    }
    if (from) {
      where.push("timestamp >= parseDateTime64BestEffort({from:String}, 3)");
      params.from = from.toISOString();
    }
    if (to) {
      where.push("timestamp <= parseDateTime64BestEffort({to:String}, 3)");
      params.to = to.toISOString();
    }

    const result = await this.client.query({
      query: `
        SELECT
          toStartOfHour(timestamp) AS bucket,
          avg(failure_probability) AS avg_failure_probability,
          avg(health_score) AS avg_health_score,
          count() AS count
        FROM ${this.db}.predictions
        WHERE ${where.join(" AND ")}
        GROUP BY bucket
        ORDER BY bucket ASC
      `,
      query_params: params,
      format: "JSONEachRow",
    });

    const rows = await result.json<Record<string, unknown>>();
    return rows.map((r) => ({
      bucket: String(r.bucket),
      avgFailureProbability: Number(r.avg_failure_probability),
      avgHealthScore: Number(r.avg_health_score),
      count: Number(r.count),
    }));
  }

  async getHealthScores(
    organizationId: string,
    resourceType?: string,
    from?: Date,
    to?: Date,
  ): Promise<HealthScoreResult[]> {
    const where: string[] = ["organization_id = {orgId:String}"];
    const params: Record<string, string> = { orgId: organizationId };
    if (resourceType) {
      where.push("resource_type = {resourceType:String}");
      params.resourceType = resourceType;
    }
    if (from) {
      where.push("hour >= parseDateTime64BestEffort({from:String}, 3)");
      params.from = from.toISOString();
    }
    if (to) {
      where.push("hour <= parseDateTime64BestEffort({to:String}, 3)");
      params.to = to.toISOString();
    }

    const result = await this.client.query({
      query: `
        SELECT
          organization_id,
          resource_type,
          resource_identifier,
          toStartOfHour(timestamp) AS hour,
          avg(health_score) AS avg_health_score,
          min(health_score) AS min_health_score,
          max(health_score) AS max_health_score,
          count() AS prediction_count
        FROM ${this.db}.predictions
        WHERE ${where.join(" AND ")}
        GROUP BY organization_id, resource_type, resource_identifier, hour
        ORDER BY hour DESC
        LIMIT 200
      `,
      query_params: params,
      format: "JSONEachRow",
    });

    const rows = await result.json<Record<string, unknown>>();
    return rows.map((r) => ({
      resourceType: String(r.resource_type),
      resourceIdentifier: String(r.resource_identifier),
      avgHealthScore: Number(r.avg_health_score),
      minHealthScore: Number(r.min_health_score),
      maxHealthScore: Number(r.max_health_score),
      predictionCount: Number(r.prediction_count),
      hour: String(r.hour),
    }));
  }

  private rowToPrediction(r: Record<string, unknown>): Prediction {
    return new Prediction({
      organizationId: String(r.organization_id),
      workspaceId: r.workspace_id ? String(r.workspace_id) : undefined,
      predictionModelId: String(r.prediction_model_id),
      resourceType: String(r.resource_type),
      resourceIdentifier: String(r.resource_identifier),
      algorithm: String(r.algorithm),
      horizon: String(r.horizon),
      predictedValue: Number(r.predicted_value),
      failureProbability: Number(r.failure_probability),
      timeToFailureSeconds: r.time_to_failure_seconds != null ? Number(r.time_to_failure_seconds) : null,
      confidenceUpper: Number(r.confidence_upper),
      confidenceLower: Number(r.confidence_lower),
      rSquared: Number(r.r_squared),
      healthScore: Number(r.health_score),
      healthStatus: String(r.health_status),
      labels: typeof r.labels === "object" && r.labels ? (r.labels as Record<string, string>) : {},
      timestamp: new Date(String(r.timestamp)),
    });
  }
}
