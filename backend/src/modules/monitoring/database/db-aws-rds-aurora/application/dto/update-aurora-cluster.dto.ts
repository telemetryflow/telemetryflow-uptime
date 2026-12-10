import { IsString, IsOptional, IsNumber, IsBoolean } from "class-validator";

export class UpdateAuroraClusterDto {
  @IsString() @IsOptional() engineVersion?: string;
  @IsNumber() @IsOptional() collectionIntervalSeconds?: number;
  @IsBoolean() @IsOptional() performanceInsightsEnabled?: boolean;
  @IsBoolean() @IsOptional() enhancedMonitoringEnabled?: boolean;
  @IsNumber() @IsOptional() minAcu?: number;
  @IsNumber() @IsOptional() maxAcu?: number;
  @IsBoolean() @IsOptional() deletionProtection?: boolean;
}
