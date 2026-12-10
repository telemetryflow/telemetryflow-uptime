export class AuroraInstanceResponseDto {
  id: string;
  instanceIdentifier: string;
  instanceArn?: string;
  instanceClass?: string;
  role: string;
  availabilityZone?: string;
  status: string;
  isServerlessV2: boolean;
  currentAcu?: number;
  promotionTier: number;
  engineVersion?: string;
  lastStatusSyncAt?: Date;
}

export class AuroraClusterResponseDto {
  id: string;
  organizationId: string;
  clusterIdentifier: string;
  clusterArn: string;
  engineType: string;
  engineVersion?: string;
  clusterStatus?: string;
  writerInstanceId?: string;
  readerInstanceIds: string[];
  clusterEndpoint?: string;
  readerEndpoint?: string;
  customEndpoints: Array<{ endpoint: string; targetInstances: string[] }>;
  availabilityZones: string[];
  isServerlessV2: boolean;
  minAcu?: number;
  maxAcu?: number;
  isGlobalDatabase: boolean;
  globalClusterArn?: string;
  backtrackWindow?: number;
  parallelQueryEnabled: boolean;
  instances: AuroraInstanceResponseDto[];
  instanceCount: number;
  lastTopologySyncAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}
