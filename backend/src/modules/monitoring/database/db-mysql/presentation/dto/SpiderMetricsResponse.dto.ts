import { ApiProperty } from "@nestjs/swagger";
import { TimeSeriesPoint } from "./QueryCacheMetricsResponse.dto";

/**
 * Spider engine time series data
 */
export class SpiderTimeSeries {
  @ApiProperty({
    description: "Connection pool used over time",
    type: [TimeSeriesPoint],
  })
  connPoolUsed: TimeSeriesPoint[];

  @ApiProperty({
    description: "Connection pool total over time",
    type: [TimeSeriesPoint],
  })
  connPoolTotal: TimeSeriesPoint[];

  @ApiProperty({
    description: "Link errors over time",
    type: [TimeSeriesPoint],
  })
  linkErrors: TimeSeriesPoint[];

  @ApiProperty({
    description: "Link threads running over time",
    type: [TimeSeriesPoint],
  })
  linkThreadsRunning: TimeSeriesPoint[];

  @ApiProperty({
    description: "Direct errors over time",
    type: [TimeSeriesPoint],
  })
  directErrors: TimeSeriesPoint[];
}

/**
 * Spider engine metrics response
 * Spider is MariaDB's sharding/storage engine
 */
export class SpiderMetricsResponseDto {
  @ApiProperty({
    description: "Spider connection pool connections used",
    example: 18,
  })
  connPoolUsed: number;

  @ApiProperty({
    description: "Spider connection pool total connections",
    example: 24,
  })
  connPoolTotal: number;

  @ApiProperty({
    description: "Spider link errors (per minute)",
    example: 0.5,
  })
  linkErrors: number;

  @ApiProperty({
    description: "Spider link threads running",
    example: 8,
  })
  linkThreadsRunning: number;

  @ApiProperty({
    description: "Spider direct errors (per minute)",
    example: 0.1,
  })
  directErrors: number;

  @ApiProperty({
    description: "Connection pool utilization (0-1)",
    example: 0.75,
  })
  connPoolUtilization: number;

  @ApiProperty({
    description: "Time series data for all Spider metrics",
    type: SpiderTimeSeries,
  })
  timeSeries: SpiderTimeSeries;
}
