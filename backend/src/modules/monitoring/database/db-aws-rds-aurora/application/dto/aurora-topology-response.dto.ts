export class AuroraTopologyEndpointDto {
  endpoint: string;
  type: string;
  targetInstances?: string[];
}

export class AuroraTopologyInstanceDto {
  id: string;
  instanceIdentifier: string;
  role: string;
  instanceClass?: string;
  availabilityZone?: string;
  status: string;
  isServerlessV2: boolean;
  currentAcu?: number;
}

export class AuroraTopologyResponseDto {
  clusterIdentifier: string;
  engineType: string;
  clusterStatus?: string;
  writer: AuroraTopologyInstanceDto;
  readers: AuroraTopologyInstanceDto[];
  endpoints: AuroraTopologyEndpointDto[];
  availabilityZones: string[];
  lastTopologySyncAt?: Date;
}
