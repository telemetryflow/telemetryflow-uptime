export class CostSyncCompletedEvent {
  constructor(
    public readonly cloudAccountId: string,
    public readonly organizationId: string,
    public readonly provider: string,
    public readonly lineItemCount: number,
    public readonly completedAt: Date,
  ) {}
}
