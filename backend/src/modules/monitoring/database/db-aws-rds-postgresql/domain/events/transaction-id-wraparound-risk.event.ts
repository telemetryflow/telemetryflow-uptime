export class TransactionIdWraparoundRiskEvent {
  public readonly occurredAt: Date;

  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly dbInstanceIdentifier: string,
    public readonly maxUsedTransactionIds: number,
    public readonly threshold: number,
    public readonly percentageUsed: number,
  ) {
    this.occurredAt = new Date();
  }
}
