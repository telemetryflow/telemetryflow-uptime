import { DomainError } from "@/shared/errors";
export enum InstanceRoleEnum {
  WRITER = "writer",
  READER = "reader",
}

export class InstanceRole {
  constructor(private readonly value: InstanceRoleEnum) {}

  get isWriter(): boolean {
    return this.value === InstanceRoleEnum.WRITER;
  }

  get isReader(): boolean {
    return this.value === InstanceRoleEnum.READER;
  }

  toString(): string {
    return this.value;
  }

  equals(other: InstanceRole): boolean {
    return this.value === other.value;
  }

  static writer(): InstanceRole {
    return new InstanceRole(InstanceRoleEnum.WRITER);
  }

  static reader(): InstanceRole {
    return new InstanceRole(InstanceRoleEnum.READER);
  }

  static fromString(s: string): InstanceRole {
    switch (s) {
      case InstanceRoleEnum.WRITER:
        return InstanceRole.writer();
      case InstanceRoleEnum.READER:
        return InstanceRole.reader();
      default:
        throw new DomainError(`Invalid instance role: "${s}"`, "INVALID_INSTANCE_ROLE");
    }
  }
}
