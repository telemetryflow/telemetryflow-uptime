import { DomainError } from "@/shared/errors";
export class CloudAccountId {
  constructor(private readonly value: string) {
    if (!value) throw new DomainError("CloudAccountId cannot be empty", "CLOUDACCOUNTID_CANNOT_BE_EMPTY");
  }

  toString(): string {
    return this.value;
  }
}
