import { ApiProperty } from "@nestjs/swagger";
import { TimeSeriesPoint } from "./QueryCacheMetricsResponse.dto";

export class AuditTimeSeries {
  @ApiProperty({ description: "Audit events rate over time", type: [TimeSeriesPoint] })
  events: TimeSeriesPoint[];

  @ApiProperty({ description: "Filtered events rate over time", type: [TimeSeriesPoint] })
  eventsFiltered: TimeSeriesPoint[];

  @ApiProperty({ description: "Lost events cumulative over time", type: [TimeSeriesPoint] })
  eventsLost: TimeSeriesPoint[];

  @ApiProperty({ description: "Written events rate over time", type: [TimeSeriesPoint] })
  eventsWritten: TimeSeriesPoint[];

  @ApiProperty({ description: "Audit log size over time", type: [TimeSeriesPoint] })
  logSize: TimeSeriesPoint[];
}

export class AuditMetricsResponseDto {
  @ApiProperty({ description: "Current audit events rate (events/sec)", example: 45 })
  events: number;

  @ApiProperty({ description: "Filtered events rate (events/sec)", example: 12 })
  eventsFiltered: number;

  @ApiProperty({ description: "Total lost events (cumulative)", example: 0 })
  eventsLost: number;

  @ApiProperty({ description: "Written events rate (events/sec)", example: 45 })
  eventsWritten: number;

  @ApiProperty({ description: "Current audit log size (bytes)", example: 2432696320 })
  logSize: number;

  @ApiProperty({ description: "Time series data for audit metrics", type: AuditTimeSeries })
  timeSeries: AuditTimeSeries;
}
