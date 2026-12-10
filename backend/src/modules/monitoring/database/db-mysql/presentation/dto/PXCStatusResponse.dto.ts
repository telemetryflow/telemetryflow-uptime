import { ApiProperty } from "@nestjs/swagger";
import { TimeSeriesPoint } from "./QueryCacheMetricsResponse.dto";

export class PXCTimeSeries {
  @ApiProperty({ description: "Cluster health over time", type: [TimeSeriesPoint] })
  clusterHealth: TimeSeriesPoint[];

  @ApiProperty({ description: "Flow control impact over time (0-1)", type: [TimeSeriesPoint] })
  flowControlImpact: TimeSeriesPoint[];

  @ApiProperty({ description: "Certification efficiency over time (0-1)", type: [TimeSeriesPoint] })
  certificationEfficiency: TimeSeriesPoint[];

  @ApiProperty({ description: "Write throughput over time (bytes/sec)", type: [TimeSeriesPoint] })
  writeThroughput: TimeSeriesPoint[];

  @ApiProperty({ description: "Replication throughput over time (bytes/sec)", type: [TimeSeriesPoint] })
  replicationThroughput: TimeSeriesPoint[];
}

export class PXCStatusResponseDto {
  @ApiProperty({ description: "Cluster health status (0=unhealthy, 1=healthy)", example: 1 })
  clusterHealth: number;

  @ApiProperty({ description: "Flow control impact (0-1, lower is better)", example: 0.02 })
  flowControlImpact: number;

  @ApiProperty({ description: "Certification efficiency (0-1, higher is better)", example: 0.999 })
  certificationEfficiency: number;

  @ApiProperty({ description: "Write throughput (bytes/sec)", example: 1048576 })
  writeThroughput: number;

  @ApiProperty({ description: "Replication throughput (bytes/sec)", example: 524288 })
  replicationThroughput: number;

  @ApiProperty({ description: "Time series data for PXC metrics", type: PXCTimeSeries })
  timeSeries: PXCTimeSeries;
}
