import { DomainError } from "@/shared/errors";
/**
 * HashedPassword value object — wraps an argon2 hash string.
 *
 * Keeps the raw plaintext out of the domain model and enforces that only
 * already-hashed values are stored.
 *
 * Immutable: all state is set at construction time and exposed via getters only.
 */
export class HashedPassword {
  private readonly value: string;

  private constructor(value: string) {
    this.value = value;
  }

  /**
   * Wrap an existing argon2 hash string.
   * @throws Error when the value is empty
   */
  static fromHash(hash: string): HashedPassword {
    if (!hash || typeof hash !== "string") {
      throw new DomainError("HashedPassword must be a non-empty string", "HASHEDPASSWORD_MUST_BE_A_NON_EMPTY_STRING");
    }

    return new HashedPassword(hash);
  }

  /** Return the raw argon2 hash string. */
  getValue(): string {
    return this.value;
  }

  /** Value-equality comparison. */
  equals(other: HashedPassword): boolean {
    return this.value === other.value;
  }

  toString(): string {
    return "[HashedPassword]";
  }
}
