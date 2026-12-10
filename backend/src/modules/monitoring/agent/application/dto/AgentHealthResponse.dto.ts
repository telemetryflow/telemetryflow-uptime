import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { AgentHostMetricsDto } from "../../presentation/dto/AgentMetrics.dto";

export class AgentHealthCheckDto {
  @ApiProperty({ description: "Health check ID" })
  id: string;

  @ApiProperty({ description: "Agent ID" })
  agentId: string;

  @ApiProperty({ description: "Status", example: "healthy" })
  status: string;

  @ApiPropertyOptional({ description: "Response time in milliseconds" })
  responseTimeMs?: number;

  @ApiPropertyOptional({ description: "Error message if unhealthy" })
  errorMessage?: string;

  @ApiProperty({
    description: "Typed metrics collected during health check",
    type: AgentHostMetricsDto,
  })
  metrics: AgentHostMetricsDto;

  @ApiProperty({ description: "Check timestamp" })
  checkedAt: Date;
}

export class AgentHealthResponseDto {
  @ApiProperty({ description: "Agent ID" })
  agentId: string;

  @ApiProperty({ description: "Current status", example: "healthy" })
  currentStatus: string;

  @ApiProperty({
    description: "Health check history",
    type: [AgentHealthCheckDto],
  })
  history: AgentHealthCheckDto[];

  @ApiProperty({ description: "Total health checks in period" })
  total: number;
}
