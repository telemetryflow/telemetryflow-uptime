import { IsString, IsOptional, IsObject, IsNumber, IsArray, IsBoolean, MaxLength, Min } from "class-validator";

export class UpdateCostBudgetRequest {
  @IsOptional() @IsString() @MaxLength(255)
  name?: string;

  @IsOptional() @IsNumber() @Min(0)
  amount?: number;

  @IsOptional() @IsString()
  currency?: string;

  @IsOptional() @IsString()
  period?: string;

  @IsOptional() @IsObject()
  scope?: Record<string, any>;

  @IsOptional() @IsArray()
  thresholds?: { level: string; percentage: number }[];

  @IsOptional() @IsBoolean()
  isEnabled?: boolean;
}
