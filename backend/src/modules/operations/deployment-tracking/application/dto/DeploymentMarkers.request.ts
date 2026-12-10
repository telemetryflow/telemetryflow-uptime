import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { IsISO8601, IsInt, IsOptional, IsString, Max, Min } from "class-validator";

/** Query params for `GET /api/v2/deployments/markers` (chart overlays). */
export class DeploymentMarkersRequestDto {
  @ApiProperty({ description: "ISO 8601 window start" })
  @IsISO8601()
  from: string;

  @ApiProperty({ description: "ISO 8601 window end" })
  @IsISO8601()
  to: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  service?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  environment?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 2000, default: 500 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2000)
  limit?: number;
}
