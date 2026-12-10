import { IsString, IsNotEmpty, IsOptional, IsObject, IsNumber, IsArray, MaxLength, Min } from "class-validator";

export class CreateCostBudgetRequest {
  @IsString() @IsNotEmpty() @MaxLength(255)
  name: string;

  @IsNumber() @Min(0)
  amount: number;

  @IsOptional() @IsString()
  currency?: string;

  @IsString() @IsNotEmpty()
  period: string;

  @IsOptional() @IsObject()
  scope?: Record<string, any>;

  @IsOptional() @IsArray()
  thresholds?: { level: string; percentage: number }[];

  @IsOptional() @IsString()
  workspaceId?: string;
}
