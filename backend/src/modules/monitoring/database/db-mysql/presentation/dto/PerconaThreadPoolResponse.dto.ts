import { ApiProperty } from "@nestjs/swagger";
import { TimeSeriesPoint } from "./QueryCacheMetricsResponse.dto";

export class PerconaThreadPoolTimeSeries {
  @ApiProperty({ description: "Total threads over time", type: [TimeSeriesPoint] })
  threads: TimeSeriesPoint[];

  @ApiProperty({ description: "Active threads over time", type: [TimeSeriesPoint] })
  activeThreads: TimeSeriesPoint[];

  @ApiProperty({ description: "Idle threads over time", type: [TimeSeriesPoint] })
  idleThreads: TimeSeriesPoint[];

  @ApiProperty({ description: "High priority threads over time", type: [TimeSeriesPoint] })
  highPrioThreads: TimeSeriesPoint[];

  @ApiProperty({ description: "Thread pool overflows over time", type: [TimeSeriesPoint] })
  overflows: TimeSeriesPoint[];

  @ApiProperty({ description: "High priority overflows over time", type: [TimeSeriesPoint] })
  highPrioOverflows: TimeSeriesPoint[];

  @ApiProperty({ description: "Thread pool waits over time", type: [TimeSeriesPoint] })
  waits: TimeSeriesPoint[];

  @ApiProperty({ description: "Thread pool queues over time", type: [TimeSeriesPoint] })
  queues: TimeSeriesPoint[];

  @ApiProperty({ description: "Utilization over time (0-1)", type: [TimeSeriesPoint] })
  utilization: TimeSeriesPoint[];
}

export class PerconaThreadPoolResponseDto {
  @ApiProperty({ description: "Total threads in pool", example: 32 })
  threads: number;

  @ApiProperty({ description: "Active threads currently executing", example: 12 })
  activeThreads: number;

  @ApiProperty({ description: "Idle threads available for work", example: 20 })
  idleThreads: number;

  @ApiProperty({ description: "High priority threads", example: 4 })
  highPrioThreads: number;

  @ApiProperty({ description: "Thread pool overflows (per minute)", example: 0 })
  overflows: number;

  @ApiProperty({ description: "High priority overflows (per minute)", example: 0 })
  highPrioOverflows: number;

  @ApiProperty({ description: "Thread pool waits", example: 152 })
  waits: number;

  @ApiProperty({ description: "Thread pool queues", example: 3 })
  queues: number;

  @ApiProperty({ description: "Utilization (0-1, higher may indicate saturation)", example: 0.375 })
  utilization: number;

  @ApiProperty({ description: "Time series data for thread pool metrics", type: PerconaThreadPoolTimeSeries })
  timeSeries: PerconaThreadPoolTimeSeries;
}
