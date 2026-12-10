import { v4 as uuidv4 } from 'uuid';
import { DomainError } from "@/shared/errors";

export class DashboardId {
  private constructor(private readonly value: string) {}

  static generate(): DashboardId {
    return new DashboardId(uuidv4());
  }

  static fromString(id: string): DashboardId {
    if (!id || typeof id !== 'string') {
      throw new DomainError('Invalid dashboard ID', "INVALID_DASHBOARD_ID");
    }
    return new DashboardId(id);
  }

  toString(): string {
    return this.value;
  }

  equals(other: DashboardId): boolean {
    return this.value === other.value;
  }
}
