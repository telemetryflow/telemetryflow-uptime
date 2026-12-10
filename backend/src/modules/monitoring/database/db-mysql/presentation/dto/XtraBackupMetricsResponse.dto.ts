import { ApiProperty } from "@nestjs/swagger";
import { TimeSeriesPoint } from "./QueryCacheMetricsResponse.dto";

export class XtraBackupTimeSeries {
  @ApiProperty({ description: "Changed pages over time", type: [TimeSeriesPoint] })
  changedPages: TimeSeriesPoint[];

  @ApiProperty({ description: "Oldest LSN over time", type: [TimeSeriesPoint] })
  oldestLsn: TimeSeriesPoint[];
}

export class XtraBackupMetricsResponseDto {
  @ApiProperty({ description: "Current changed page count", example: 15000 })
  changedPages: number;

  @ApiProperty({ description: "Oldest tracked LSN value", example: 987654321 })
  oldestLsn: number;

  @ApiProperty({ description: "Time series data for XtraBackup metrics", type: XtraBackupTimeSeries })
  timeSeries: XtraBackupTimeSeries;
}
