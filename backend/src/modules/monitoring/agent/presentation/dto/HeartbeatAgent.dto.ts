import { ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsOptional,
  IsNumber,
  IsObject,
  IsIn,
  Min,
  ValidateNested,
} from "class-validator";
import { Type } from "class-transformer";
import { AgentStatusEnum } from "../../domain/value-objects";
import { AgentHostMetricsDto } from "./AgentMetrics.dto";

export class HeartbeatAgentDto {
  @ApiPropertyOptional({
    description: "Agent status",
    enum: Object.values(AgentStatusEnum),
    example: "healthy",
  })
  @IsOptional()
  @IsIn(Object.values(AgentStatusEnum))
  status?: string;

  @ApiPropertyOptional({
    description: "Response time in milliseconds",
    example: 150,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  responseTimeMs?: number;

  @ApiPropertyOptional({
    description: "Typed metrics collected from TFO-Agent",
    type: AgentHostMetricsDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => AgentHostMetricsDto)
  metrics?: AgentHostMetricsDto;

  @ApiPropertyOptional({
    description:
      "Raw metrics for backwards compatibility (deprecated, use metrics instead)",
    deprecated: true,
  })
  @IsOptional()
  @IsObject()
  rawMetrics?: Record<string, unknown>;

  @ApiPropertyOptional({
    description:
      "System info payload from TFO-Agent Go binary (flat structure with host, CPU, memory, disk, network metrics)",
  })
  @IsOptional()
  @IsObject()
  systemInfo?: Record<string, unknown>;

  @ApiPropertyOptional({
    description:
      "Agent tags/labels from config (environment, region, cluster, datacenter, etc.)",
    example: { environment: "prod", region: "ap-southeast-3" },
  })
  @IsOptional()
  @IsObject()
  tags?: Record<string, string>;
}
