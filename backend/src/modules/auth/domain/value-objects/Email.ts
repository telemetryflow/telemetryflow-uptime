import { DomainError } from "@/shared/errors";
/**
 * Email value object — wraps and validates an email address string.
 *
 * Immutable: all state is set at construction time and exposed via getters only.
 */
export class Email {
  private static readonly EMAIL_REGEX =
    /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/;

  private readonly value: string;

  private constructor(value: string) {
    this.value = value;
  }

  /**
   * Create an Email value object from a raw string.
   * @throws Error when the address is invalid
   */
  static create(raw: string): Email {
    if (!raw || typeof raw !== "string") {
      throw new DomainError("Email must be a non-empty string", "EMAIL_MUST_BE_A_NON_EMPTY_STRING");
    }

    const normalised = raw.trim().toLowerCase();

    if (!Email.EMAIL_REGEX.test(normalised)) {
      throw new DomainError(`Invalid email address: "${raw}"`, "INVALID_EMAIL_ADDRESS");
    }

    return new Email(normalised);
  }

  /** Return the normalised email address string. */
  getValue(): string {
    return this.value;
  }

  /** Value-equality comparison. */
  equals(other: Email): boolean {
    return this.value === other.value;
  }

  toString(): string {
    return this.value;
  }
}
