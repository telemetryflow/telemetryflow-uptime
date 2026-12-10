import { ApiProperty } from "@nestjs/swagger";
import { TimeSeriesPoint } from "./QueryCacheMetricsResponse.dto";

/**
 * Aria pagecache time series data
 */
export class AriaPagecacheTimeSeries {
  @ApiProperty({
    description: "Aria pagecache hit ratio over time",
    type: [TimeSeriesPoint],
  })
  hitRatio: TimeSeriesPoint[];

  @ApiProperty({
    description: "Aria pagecache blocks used over time",
    type: [TimeSeriesPoint],
  })
  blocksUsed: TimeSeriesPoint[];

  @ApiProperty({
    description: "Aria pagecache blocks unused over time",
    type: [TimeSeriesPoint],
  })
  blocksUnused: TimeSeriesPoint[];

  @ApiProperty({
    description: "Aria pagecache blocks not flushed over time",
    type: [TimeSeriesPoint],
  })
  blocksNotFlushed: TimeSeriesPoint[];

  @ApiProperty({
    description: "Aria pagecache read requests over time",
    type: [TimeSeriesPoint],
  })
  readRequests: TimeSeriesPoint[];

  @ApiProperty({
    description: "Aria pagecache reads over time",
    type: [TimeSeriesPoint],
  })
  reads: TimeSeriesPoint[];

  @ApiProperty({
    description: "Aria pagecache write requests over time",
    type: [TimeSeriesPoint],
  })
  writeRequests: TimeSeriesPoint[];

  @ApiProperty({
    description: "Aria pagecache writes over time",
    type: [TimeSeriesPoint],
  })
  writes: TimeSeriesPoint[];
}

/**
 * Aria engine metrics response
 * Aria is MariaDB's crash-safe storage engine
 */
export class AriaMetricsResponseDto {
  @ApiProperty({
    description: "Aria pagecache hit ratio (0-1, higher is better)",
    example: 0.98,
  })
  pagecacheHitRatio: number;

  @ApiProperty({
    description: "Aria pagecache blocks used",
    example: 8523,
  })
  blocksUsed: number;

  @ApiProperty({
    description: "Aria pagecache blocks unused",
    example: 1477,
  })
  blocksUnused: number;

  @ApiProperty({
    description: "Aria pagecache blocks not flushed",
    example: 23,
  })
  blocksNotFlushed: number;

  @ApiProperty({
    description: "Aria pagecache read requests",
    example: 1523423,
  })
  readRequests: number;

  @ApiProperty({
    description: "Aria pagecache reads (cache misses)",
    example: 28456,
  })
  reads: number;

  @ApiProperty({
    description: "Aria pagecache write requests",
    example: 42523,
  })
  writeRequests: number;

  @ApiProperty({
    description: "Aria pagecache writes",
    example: 42523,
  })
  writes: number;

  @ApiProperty({
    description: "Time series data for all Aria metrics",
    type: AriaPagecacheTimeSeries,
  })
  timeSeries: AriaPagecacheTimeSeries;
}
