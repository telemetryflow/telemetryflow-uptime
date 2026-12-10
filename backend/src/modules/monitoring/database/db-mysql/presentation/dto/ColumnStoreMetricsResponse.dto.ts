import { ApiProperty } from "@nestjs/swagger";
import { TimeSeriesPoint } from "./QueryCacheMetricsResponse.dto";

/**
 * ColumnStore time series data
 */
export class ColumnStoreTimeSeries {
  @ApiProperty({
    description: "Total extents over time",
    type: [TimeSeriesPoint],
  })
  extentTotal: TimeSeriesPoint[];

  @ApiProperty({
    description: "Used extents over time",
    type: [TimeSeriesPoint],
  })
  extentUsed: TimeSeriesPoint[];

  @ApiProperty({
    description: "PM cache hit ratio over time",
    type: [TimeSeriesPoint],
  })
  pmCacheHitRatio: TimeSeriesPoint[];

  @ApiProperty({
    description: "PM cache blocks used over time",
    type: [TimeSeriesPoint],
  })
  pmCacheBlocksUsed: TimeSeriesPoint[];

  @ApiProperty({
    description: "PM cache blocks total over time",
    type: [TimeSeriesPoint],
  })
  pmCacheBlocksTotal: TimeSeriesPoint[];

  @ApiProperty({
    description: "Batch insert rows over time",
    type: [TimeSeriesPoint],
  })
  batchInsertRows: TimeSeriesPoint[];

  @ApiProperty({
    description: "Batch insert blocks over time",
    type: [TimeSeriesPoint],
  })
  batchInsertBlocks: TimeSeriesPoint[];
}

/**
 * ColumnStore metrics response
 * ColumnStore is MariaDB's columnar analytics engine
 */
export class ColumnStoreMetricsResponseDto {
  @ApiProperty({
    description: "Total number of extents",
    example: 1024,
  })
  extentTotal: number;

  @ApiProperty({
    description: "Number of extents used",
    example: 856,
  })
  extentUsed: number;

  @ApiProperty({
    description: "PM cache hit ratio (0-1, higher is better)",
    example: 0.92,
  })
  pmCacheHitRatio: number;

  @ApiProperty({
    description: "PM cache blocks used",
    example: 7243,
  })
  pmCacheBlocksUsed: number;

  @ApiProperty({
    description: "PM cache blocks total",
    example: 8192,
  })
  pmCacheBlocksTotal: number;

  @ApiProperty({
    description: "Batch insert rows (per minute)",
    example: 152342,
  })
  batchInsertRows: number;

  @ApiProperty({
    description: "Batch insert blocks (per minute)",
    example: 234,
  })
  batchInsertBlocks: number;

  @ApiProperty({
    description: "Time series data for all ColumnStore metrics",
    type: ColumnStoreTimeSeries,
  })
  timeSeries: ColumnStoreTimeSeries;
}
