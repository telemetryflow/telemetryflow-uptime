import { DomainError } from "@/shared/errors";
export class InstanceId {
  constructor(private readonly value: string) {
    if (!value) throw new DomainError("InstanceId cannot be empty", "INSTANCE_ID_EMPTY");
  }

  getValue(): string {
    return this.value;
  }

  equals(other: InstanceId): boolean {
    return this.value === other.value;
  }
}
