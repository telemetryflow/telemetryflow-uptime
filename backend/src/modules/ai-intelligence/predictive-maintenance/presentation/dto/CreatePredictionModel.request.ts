import { IsString, IsOptional, IsNumber, IsArray, IsEnum, Min, Max, ValidateNested } from "class-validator";
import { Type } from "class-transformer";

class HoltWintersConfigDto {
  @IsNumber() @Min(0) @Max(1) alpha: number;
  @IsNumber() @Min(0) @Max(1) beta: number;
  @IsNumber() @Min(0) @Max(1) gamma: number;
}

export class CreatePredictionModelRequestDto {
  @IsString() name: string;
  @IsString() resourceType: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsString() algorithm?: string;
  @IsOptional() @IsArray() @IsString({ each: true }) horizons?: string[];
  @IsOptional() @IsNumber() lookbackMultiplier?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(1) alertThreshold?: number;
  @IsOptional() @ValidateNested() @Type(() => HoltWintersConfigDto) holtWintersConfig?: HoltWintersConfigDto;
  @IsOptional() @IsArray() @IsString({ each: true }) notificationChannelIds?: string[];
  @IsOptional() @IsString() workspaceId?: string;
}
