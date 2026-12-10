import { ApiProperty } from "@nestjs/swagger";
import { TimeSeriesPoint } from "./QueryCacheMetricsResponse.dto";

export class QRTBucketEntry {
  @ApiProperty({ description: "Time range label (e.g. '0-1ms', '1-10ms')" })
  range: string;

  @ApiProperty({ description: "Number of queries in this bucket" })
  count: number;

  @ApiProperty({ description: "Total response time in this bucket (ms)" })
  total: number;

  @ApiProperty({ description: "Percentage of total queries in this bucket" })
  pctOfTotal: number;
}

export class QRTPercentileTrends {
  @ApiProperty({ description: "p50 latency trend", type: [TimeSeriesPoint] })
  p50: TimeSeriesPoint[];

  @ApiProperty({ description: "p95 latency trend", type: [TimeSeriesPoint] })
  p95: TimeSeriesPoint[];

  @ApiProperty({ description: "p99 latency trend", type: [TimeSeriesPoint] })
  p99: TimeSeriesPoint[];

  @ApiProperty({ description: "Percentage below 1ms trend", type: [TimeSeriesPoint] })
  pctBelow1ms: TimeSeriesPoint[];

  @ApiProperty({ description: "Percentage above 100ms trend", type: [TimeSeriesPoint] })
  pctAbove100ms: TimeSeriesPoint[];
}

export class QueryResponseTimeResponseDto {
  @ApiProperty({ description: "Latest p50 latency (ms)", example: 0.15 })
  p50: number;

  @ApiProperty({ description: "Latest p95 latency (ms)", example: 2.5 })
  p95: number;

  @ApiProperty({ description: "Latest p99 latency (ms)", example: 15.0 })
  p99: number;

  @ApiProperty({ description: "Percentage of queries below 1ms", example: 0.85 })
  pctBelow1ms: number;

  @ApiProperty({ description: "Percentage of queries above 100ms", example: 0.02 })
  pctAbove100ms: number;

  @ApiProperty({ description: "Histogram buckets keyed by time range", type: Object })
  buckets: Record<string, Array<{ time: Date; count: number; total: number }>>;

  @ApiProperty({ description: "Percentile trend lines", type: QRTPercentileTrends })
  timeSeries: QRTPercentileTrends;
}
