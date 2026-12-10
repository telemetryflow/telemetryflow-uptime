import { ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsString,
  IsOptional,
  IsNumber,
  IsUUID,
  IsIn,
  Min,
  Max,
} from "class-validator";
import { Type } from "class-transformer";
import { AgentTypeEnum, AgentStatusEnum } from "../../domain/value-objects";

export class ListAgentsQueryDto {
  @ApiPropertyOptional({ description: "Page number", default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ description: "Items per page", default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(100)
  limit?: number = 20;

  @ApiPropertyOptional({ description: "Filter by organization ID" })
  @IsOptional()
  @IsUUID()
  organizationId?: string;

  @ApiPropertyOptional({ description: "Filter by workspace ID" })
  @IsOptional()
  @IsUUID()
  workspaceId?: string;

  @ApiPropertyOptional({ description: "Filter by tenant ID" })
  @IsOptional()
  @IsUUID()
  tenantId?: string;

  @ApiPropertyOptional({
    description: "Filter by agent type",
    enum: Object.values(AgentTypeEnum),
  })
  @IsOptional()
  @IsIn(Object.values(AgentTypeEnum))
  type?: string;

  @ApiPropertyOptional({
    description: "Filter by agent status",
    enum: Object.values(AgentStatusEnum),
  })
  @IsOptional()
  @IsIn(Object.values(AgentStatusEnum))
  status?: string;

  @ApiPropertyOptional({ description: "Filter by name (partial match)" })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ description: "Filter by host (partial match)" })
  @IsOptional()
  @IsString()
  host?: string;

  @ApiPropertyOptional({
    description:
      "Only return agents seen within this many minutes (driven by global time range on the frontend)",
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  lastSeenWithinMinutes?: number;
}
