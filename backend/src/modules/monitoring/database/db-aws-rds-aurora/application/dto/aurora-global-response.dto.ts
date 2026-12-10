import { IsOptional, IsString, IsNumber } from "class-validator";

export class GlobalSecondaryClusterDto {
  clusterId: string;
  region: string;
  status: string;
  replicationLagMs?: number;
}

export class AuroraGlobalResponseDto {
  globalClusterArn: string;
  globalClusterIdentifier: string;
  primaryRegion: string;
  secondaryClusters: GlobalSecondaryClusterDto[];
  replicationStatus?: string;
  rpoLagSeconds?: number;
  failoverHistory: Array<{
    timestamp: string;
    previousPrimary: string;
    newPrimary: string;
    type: string;
  }>;
}

export class AuroraFeaturesResponseDto {
  parallelQuery: {
    enabled: boolean;
    attempted: number;
    executed: number;
    hitRatio?: number;
  } | null;
  backtrack: {
    enabled: boolean;
    windowSeconds: number;
    changeRecordsStored: number;
    windowAlert: boolean;
  } | null;
  queryPlanManagement: {
    captureMode: string;
    enforcementMode: string;
    approvedPlans: number;
    rejectedPlans: number;
  } | null;
  clone: {
    isClone: boolean;
    sourceClusterArn?: string;
    cloneType?: string;
  } | null;
}

export class AuroraEventsQueryDto {
  @IsOptional() @IsString() event_type?: string;
  @IsOptional() @IsString() from?: string;
  @IsOptional() @IsString() to?: string;
  @IsOptional() @IsNumber() page?: number;
  @IsOptional() @IsNumber() limit?: number;
}
