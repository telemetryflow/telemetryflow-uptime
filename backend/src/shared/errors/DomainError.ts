/**
 * Domain Error
 *
 * Thrown when a domain invariant / business rule is violated (e.g. a value
 * object guard, an aggregate rule). Maps to HTTP 400 so the real reason reaches
 * the client instead of being masked as a generic 500. Framework-free (extends
 * the plain BaseError), so it is safe to throw from the domain layer.
 */

import { BaseError } from "./BaseError";

export class DomainError extends BaseError {
  constructor(
    message: string,
    errorCode = "DOMAIN_RULE_VIOLATION",
    details?: Record<string, any>,
  ) {
    super(message, 400, errorCode, true, details);
    this.name = "DomainError";
  }
}
