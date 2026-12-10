export class RecordScalingEventCommand {
  constructor(
    public readonly organizationId: string,
    public readonly clusterIdentifier: string,
    public readonly instanceIdentifier: string,
    public readonly previousAcu: number,
    public readonly newAcu: number,
    public readonly timestamp: string,
  ) {}
}
