import { ValueObject } from "@/shared/domain/base/ValueObject";
import { v4 as uuidv4, validate as uuidValidate } from "uuid";
import { DomainError } from "@/shared/errors";

export class ClusterId extends ValueObject<string> {
  private constructor(value: string) {
    super(value);
  }

  static generate(): ClusterId {
    return new ClusterId(uuidv4());
  }

  static fromString(id: string): ClusterId {
    if (!id || typeof id !== "string") {
      throw new DomainError("ClusterId must be a valid string", "INVALID_CLUSTER_ID");
    }
    ClusterId.validate(id);
    return new ClusterId(id);
  }

  toString(): string {
    return this.props;
  }

  /**
   * Validate a raw cluster id. The base `ValueObject` constructor does NOT call
   * this, so `fromString` invokes it explicitly. ClusterId values are
   * interpolated into ClickHouse queries in several read handlers; rejecting
   * anything that is not a canonical UUID here closes that injection surface at
   * the domain boundary (defense-in-depth alongside parameterized queries).
   */
  static validate(value: string): void {
    if (!value) {
      throw new DomainError("ClusterId cannot be empty", "CLUSTER_ID_EMPTY");
    }
    if (!uuidValidate(value)) {
      throw new DomainError(
        "ClusterId must be a valid UUID",
        "INVALID_CLUSTER_ID",
      );
    }
  }
}
