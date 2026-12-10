import { DomainError } from "@/shared/errors";
export class TsdbInstanceId {
  constructor(private readonly value: string) {
    if (
      !value ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        value,
      )
    ) {
      throw new DomainError("Invalid UUID format for TsdbInstanceId", "INVALID_INSTANCE_ID");
    }
  }
  getValue(): string {
    return this.value;
  }
  equals(other: TsdbInstanceId): boolean {
    return this.value === other.value;
  }
}
