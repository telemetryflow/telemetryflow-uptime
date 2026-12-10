export interface TableCapacityProps {
  provisionedRCU: number;
  provisionedWCU: number;
  consumedRCU: number;
  consumedWCU: number;
  billingMode: 'PROVISIONED' | 'PAY_PER_REQUEST';
}

export class TableCapacity {
  readonly provisionedRCU: number;
  readonly provisionedWCU: number;
  readonly consumedRCU: number;
  readonly consumedWCU: number;
  readonly billingMode: 'PROVISIONED' | 'PAY_PER_REQUEST';

  constructor(props: TableCapacityProps) {
    Object.assign(this, props);
  }

  get readUtilizationPct(): number {
    if (this.billingMode === 'PAY_PER_REQUEST' || this.provisionedRCU === 0) return 0;
    return (this.consumedRCU / this.provisionedRCU) * 100;
  }

  get writeUtilizationPct(): number {
    if (this.billingMode === 'PAY_PER_REQUEST' || this.provisionedWCU === 0) return 0;
    return (this.consumedWCU / this.provisionedWCU) * 100;
  }

  get isReadThrottled(): boolean {
    return this.readUtilizationPct > 100;
  }

  get isWriteThrottled(): boolean {
    return this.writeUtilizationPct > 100;
  }

  get isCapacityWarning(): boolean {
    return this.readUtilizationPct > 80 || this.writeUtilizationPct > 80;
  }

  toObject(): TableCapacityProps {
    return {
      provisionedRCU: this.provisionedRCU,
      provisionedWCU: this.provisionedWCU,
      consumedRCU: this.consumedRCU,
      consumedWCU: this.consumedWCU,
      billingMode: this.billingMode,
    };
  }

  static fromObject(obj: Record<string, unknown>): TableCapacity {
    return new TableCapacity({
      provisionedRCU: (obj.provisionedRCU as number) || 0,
      provisionedWCU: (obj.provisionedWCU as number) || 0,
      consumedRCU: (obj.consumedRCU as number) || 0,
      consumedWCU: (obj.consumedWCU as number) || 0,
      billingMode: (obj.billingMode as 'PROVISIONED' | 'PAY_PER_REQUEST') || 'PAY_PER_REQUEST',
    });
  }
}
