import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export class PodLogLineDto {
  @ApiProperty({ description: "ISO8601 timestamp of the log line" })
  timestamp: string;

  @ApiProperty({ description: "Namespace the pod belongs to" })
  namespace: string;

  @ApiProperty({ description: "Pod name" })
  podName: string;

  @ApiProperty({ description: "Container name" })
  containerName: string;

  @ApiPropertyOptional({ description: "Node the pod is running on" })
  nodeName: string;

  @ApiPropertyOptional({ description: "Deployment the pod belongs to" })
  deploymentName: string;

  @ApiProperty({ description: "Raw log line" })
  logLine: string;
}

export class PodLogsResponseDto {
  @ApiProperty({ description: "Log lines", type: [PodLogLineDto] })
  logs: PodLogLineDto[];

  @ApiProperty({ description: "Total log lines returned" })
  total: number;

  @ApiProperty({ description: "Query start time (ISO8601)" })
  from: string;

  @ApiProperty({ description: "Query end time (ISO8601)" })
  to: string;
}
