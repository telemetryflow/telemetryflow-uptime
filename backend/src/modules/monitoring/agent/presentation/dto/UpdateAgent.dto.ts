import { ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsString,
  IsOptional,
  IsNumber,
  IsObject,
  MaxLength,
  Min,
  Max,
} from "class-validator";

export class UpdateAgentDto {
  @ApiPropertyOptional({
    description: "Agent name",
    example: "otel-collector-01",
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @ApiPropertyOptional({ description: "Agent host", example: "192.168.1.100" })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  host?: string;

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
    example: { env: "production" },
  })
  @IsOptional()
  @IsObject()
  labels?: Record<string, string>;

  @ApiPropertyOptional({ description: "Agent configuration" })
  @IsOptional()
  @IsObject()
  config?: Record<string, unknown>;
}
