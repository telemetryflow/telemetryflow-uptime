import { DomainError } from "@/shared/errors";
export class InstanceId {
  constructor(private readonly value: string) {
    if (
      !value ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        value,
      )
    ) {
      throw new DomainError("Invalid UUID format for InstanceId", "INVALID_INSTANCE_ID");
    }
  }
  getValue(): string {
    return this.value;
  }
  equals(other: InstanceId): boolean {
    return this.value === other.value;
  }
}
