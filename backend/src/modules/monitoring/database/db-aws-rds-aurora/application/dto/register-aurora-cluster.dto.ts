import { IsString, IsUUID, IsOptional, IsBoolean, IsNumber, IsEnum, Min, Max, Length } from "class-validator";

export class RegisterAuroraClusterDto {
  // NOTE: organizationId is intentionally NOT accepted from the client. The
  // owning org is resolved server-side from the caller's JWT in the controller
  // (getOrgId). Accepting it here allowed cross-tenant registration.
  @IsUUID() @IsOptional() workspaceId?: string;
  @IsString() @Length(1, 255) clusterIdentifier: string;
  @IsEnum(['aurora-mysql', 'aurora-postgresql']) engineType: string;
  @IsString() @IsOptional() engineVersion?: string;
  @IsString() @IsOptional() credentialReference?: string;
  @IsNumber() @IsOptional() @Min(10) @Max(300) collectionIntervalSeconds?: number;
  @IsBoolean() @IsOptional() performanceInsightsEnabled?: boolean;
  @IsBoolean() @IsOptional() enhancedMonitoringEnabled?: boolean;
  @IsBoolean() @IsOptional() isServerlessV2?: boolean;
  @IsNumber() @IsOptional() minAcu?: number;
  @IsNumber() @IsOptional() maxAcu?: number;
  @IsBoolean() @IsOptional() isGlobalDatabase?: boolean;
  @IsString() @IsOptional() awsRegion?: string;
}
