export type ReplicationSeverity = "healthy" | "warning" | "critical";

export class ReplicationLag {
  constructor(public readonly lagMs: number) {}

  get isHealthy(): boolean {
    return this.lagMs < 100;
  }

  get isWarning(): boolean {
    return this.lagMs >= 100 && this.lagMs < 500;
  }

  get isCritical(): boolean {
    return this.lagMs >= 500;
  }

  get severity(): ReplicationSeverity {
    if (this.isCritical) return "critical";
    if (this.isWarning) return "warning";
    return "healthy";
  }

  get lagSeconds(): number {
    return this.lagMs / 1000;
  }

  equals(other: ReplicationLag): boolean {
    return this.lagMs === other.lagMs;
  }

  static fromSeconds(seconds: number): ReplicationLag {
    return new ReplicationLag(seconds * 1000);
  }

  static zero(): ReplicationLag {
    return new ReplicationLag(0);
  }
}
