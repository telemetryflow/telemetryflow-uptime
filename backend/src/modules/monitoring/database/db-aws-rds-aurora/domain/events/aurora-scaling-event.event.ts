export type AuroraScalingDirection = "scale-up" | "scale-down";

export class AuroraScalingEvent {
  constructor(
    public readonly clusterId: string,
    public readonly clusterIdentifier: string,
    public readonly instanceIdentifier: string,
    public readonly direction: AuroraScalingDirection,
    public readonly previousAcu: number,
    public readonly currentAcu: number,
    public readonly organizationId: string,
  ) {}
}
