import { ApiProperty } from "@nestjs/swagger";

/** Stat-row metrics for the AI-Obs overview. */
export class AiObsOverviewResponse {
  @ApiProperty() traceCount!: number;
  @ApiProperty() spanCount!: number;
  @ApiProperty({ description: "Fraction 0..1 of error spans" }) errorRate!: number;
  @ApiProperty({ description: "95th percentile span latency (ms)" }) p95LatencyMs!: number;
  @ApiProperty() totalTokens!: number;
  @ApiProperty() totalCost!: number;
  @ApiProperty() modelCount!: number;
}

/** One AI trace row. */
export class LlmTraceResponse {
  @ApiProperty() traceId!: string;
  @ApiProperty() name!: string;
  @ApiProperty() kind!: string;
  @ApiProperty() statusCode!: string;
  @ApiProperty() latencyMs!: number;
  @ApiProperty() totalTokens!: number;
  @ApiProperty() inputTokens!: number;
  @ApiProperty() outputTokens!: number;
  @ApiProperty() spanCount!: number;
  @ApiProperty() costEstimate!: number;
  @ApiProperty() userId!: string;
  @ApiProperty() sessionId!: string;
  @ApiProperty({ description: "UTC datetime string" }) timestamp!: string;
  @ApiProperty({ description: "Dominant (most-frequent) model across the trace's spans" })
  model!: string;
  @ApiProperty({ type: [String], description: "Distinct model ids seen in the trace" })
  models!: string[];
  @ApiProperty({ description: "Count of error spans in the trace" }) errorCount!: number;
}

/** One span within a trace. */
export class LlmSpanResponse {
  @ApiProperty() spanId!: string;
  @ApiProperty() parentSpanId!: string;
  @ApiProperty() traceId!: string;
  @ApiProperty() name!: string;
  @ApiProperty() spanKind!: string;
  @ApiProperty() modelId!: string;
  @ApiProperty() providerType!: string;
  @ApiProperty() latencyMs!: number;
  @ApiProperty({ description: "UTC datetime string" }) timestamp!: string;
  @ApiProperty({ description: "UTC epoch milliseconds" }) timestampMs!: number;
  @ApiProperty() promptTokens!: number;
  @ApiProperty() completionTokens!: number;
  @ApiProperty() totalTokens!: number;
  @ApiProperty() statusCode!: string;
  @ApiProperty() errorType!: string;
  @ApiProperty() costEstimate!: number;
  @ApiProperty() promptSummary!: string;
  @ApiProperty() completionSummary!: string;
  @ApiProperty({ description: "Sanitized attributes JSON string" }) attributes!: string;
}

/** Pagination metadata. */
export class ListMeta {
  @ApiProperty() total!: number;
  @ApiProperty() page!: number;
  @ApiProperty() limit!: number;
}
