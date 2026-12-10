import { ApiProperty } from "@nestjs/swagger";
import { TimeSeriesPoint } from "./QueryCacheMetricsResponse.dto";

/**
 * Thread pool time series data
 */
export class ThreadPoolTimeSeries {
  @ApiProperty({
    description: "Total threads over time",
    type: [TimeSeriesPoint],
  })
  threads: TimeSeriesPoint[];

  @ApiProperty({
    description: "Active threads over time",
    type: [TimeSeriesPoint],
  })
  activeThreads: TimeSeriesPoint[];

  @ApiProperty({
    description: "Idle threads over time",
    type: [TimeSeriesPoint],
  })
  idleThreads: TimeSeriesPoint[];

  @ApiProperty({
    description: "Thread pool overflows over time",
    type: [TimeSeriesPoint],
  })
  overflows: TimeSeriesPoint[];

  @ApiProperty({
    description: "Thread pool waits over time",
    type: [TimeSeriesPoint],
  })
  waits: TimeSeriesPoint[];

  @ApiProperty({
    description: "Thread pool queues over time",
    type: [TimeSeriesPoint],
  })
  queues: TimeSeriesPoint[];
}

/**
 * Thread pool metrics response
 * Thread pool is MariaDB's connection pooling feature
 */
export class ThreadPoolMetricsResponseDto {
  @ApiProperty({
    description: "Total number of threads in pool",
    example: 20,
  })
  threads: number;

  @ApiProperty({
    description: "Active threads currently executing",
    example: 12,
  })
  activeThreads: number;

  @ApiProperty({
    description: "Idle threads available for work",
    example: 8,
  })
  idleThreads: number;

  @ApiProperty({
    description: "Thread pool overflows (per minute)",
    example: 0.2,
  })
  overflows: number;

  @ApiProperty({
    description: "Thread pool waits (per minute)",
    example: 152,
  })
  waits: number;

  @ApiProperty({
    description: "Thread pool queues",
    example: 3,
  })
  queues: number;

  @ApiProperty({
    description:
      "Thread pool utilization (0-1, higher may indicate saturation)",
    example: 0.6,
  })
  utilization: number;

  @ApiProperty({
    description: "Time series data for all thread pool metrics",
    type: ThreadPoolTimeSeries,
  })
  timeSeries: ThreadPoolTimeSeries;
}
