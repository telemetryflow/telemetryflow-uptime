export class ACUCapacityDto {
  instanceIdentifier: string;
  currentAcu: number;
  minAcu: number;
  maxAcu: number;
  utilizationPct: number;
}

export class AuroraScalingEventDto {
  timestamp: string;
  instanceIdentifier: string;
  previousAcu: number;
  newAcu: number;
  direction: string;
}

export class AuroraServerlessResponseDto {
  instances: ACUCapacityDto[];
  scalingEvents: AuroraScalingEventDto[];
  estimatedAcuHours: number;
}
