export class TsdbMaterializationLagAlertEvent {
  constructor(
    public readonly instanceId: string,
    public readonly caggName: string,
    public readonly lagSeconds: number,
    public readonly organizationId: string,
  ) {}
}
