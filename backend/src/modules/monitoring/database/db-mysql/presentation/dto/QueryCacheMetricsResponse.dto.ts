import { ApiProperty } from "@nestjs/swagger";

/**
 * Time series data point
 */
export class TimeSeriesPoint {
  @ApiProperty({ description: "Timestamp of the data point", type: Date })
  time: Date;

  @ApiProperty({ description: "Value at the timestamp" })
  value: number;
}

/**
 * Query cache time series data
 */
export class QueryCacheTimeSeries {
  @ApiProperty({
    description: "Query cache hit ratio over time",
    type: [TimeSeriesPoint],
  })
  hitRatio: TimeSeriesPoint[];

  @ApiProperty({
    description: "Query cache fragmentation over time",
    type: [TimeSeriesPoint],
  })
  fragmentation: TimeSeriesPoint[];

  @ApiProperty({
    description: "Query cache memory utilization over time",
    type: [TimeSeriesPoint],
  })
  memoryUtilization: TimeSeriesPoint[];

  @ApiProperty({
    description: "Number of queries in cache over time",
    type: [TimeSeriesPoint],
  })
  queriesInCache: TimeSeriesPoint[];

  @ApiProperty({
    description: "Free memory in query cache over time",
    type: [TimeSeriesPoint],
  })
  freeMemory: TimeSeriesPoint[];

  @ApiProperty({
    description: "Low memory prunes over time",
    type: [TimeSeriesPoint],
  })
  lowmemPrunes: TimeSeriesPoint[];
}

/**
 * Query cache metrics response
 * Query cache was removed in MySQL 8.0 but is still available in MariaDB
 */
export class QueryCacheMetricsResponseDto {
  @ApiProperty({
    description: "Query cache hit ratio (0-1, higher is better)",
    example: 0.85,
  })
  hitRatio: number;

  @ApiProperty({
    description: "Query cache fragmentation (0-1, lower is better)",
    example: 0.15,
  })
  fragmentation: number;

  @ApiProperty({
    description: "Query cache memory utilization (0-1)",
    example: 0.72,
  })
  memoryUtilization: number;

  @ApiProperty({
    description: "Number of queries currently in cache",
    example: 1523,
  })
  queriesInCache: number;

  @ApiProperty({
    description: "Free memory in query cache (bytes)",
    example: 1048576,
  })
  freeMemory: number;

  @ApiProperty({
    description: "Low memory prunes (per minute)",
    example: 2.5,
  })
  lowmemPrunes: number;

  @ApiProperty({
    description: "Time series data for all query cache metrics",
    type: QueryCacheTimeSeries,
  })
  timeSeries: QueryCacheTimeSeries;
}
