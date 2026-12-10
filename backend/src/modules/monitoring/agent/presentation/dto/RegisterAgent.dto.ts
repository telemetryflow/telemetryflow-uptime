import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsNumber,
  IsObject,
  IsUUID,
  IsIn,
  MaxLength,
  Min,
  Max,
} from "class-validator";
import { AgentTypeEnum } from "../../domain/value-objects";

export class RegisterAgentDto {
  @ApiProperty({ description: "Agent name", example: "otel-collector-01" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;

  @ApiProperty({
    description: "Agent type",
    example: "otel-collector",
    enum: Object.values(AgentTypeEnum),
  })
  @IsString()
  @IsIn(Object.values(AgentTypeEnum))
  type: string;

  @ApiProperty({ description: "Agent host", example: "192.168.1.100" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  host: string;

  @ApiPropertyOptional({ description: "Agent port", example: 4317 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(65535)
  port?: number;

  @ApiPropertyOptional({ description: "Agent version", example: "0.88.0" })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  version?: string;

  @ApiPropertyOptional({
    description: "Agent labels",
    example: { env: "production", region: "us-east-1" },
  })
  @IsOptional()
  @IsObject()
  labels?: Record<string, string>;

  @ApiPropertyOptional({
    description: "Agent configuration",
    example: { receivers: ["otlp"], exporters: ["logging"] },
  })
  @IsOptional()
  @IsObject()
  config?: Record<string, unknown>;

  @ApiProperty({ description: "Organization ID" })
  @IsUUID()
  organizationId: string;

  @ApiPropertyOptional({ description: "Workspace ID" })
  @IsOptional()
  @IsUUID()
  workspaceId?: string;

  @ApiPropertyOptional({ description: "Tenant ID" })
  @IsOptional()
  @IsUUID()
  tenantId?: string;
}
