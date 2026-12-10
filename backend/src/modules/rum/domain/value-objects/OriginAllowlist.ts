import { DomainError } from "@/shared/errors";
/**
 * OriginAllowlist — the set of web origins allowed to ship RUM telemetry for an app.
 *
 * Enforced server-side at the ingestion edge (Wave 3). Each entry is an origin
 * (`scheme://host[:port]`) that may use a trailing `*` wildcard on the port or host
 * segment (e.g. `http://localhost:*`, `https://*.example.com`). This is the real
 * security boundary for browser-shipped telemetry — the public key is not secret.
 *
 * Pure domain (no framework imports). Immutable — mutators return new instances.
 */
export class OriginAllowlist {
  private readonly origins: readonly string[];

  private constructor(origins: string[]) {
    const normalized = origins
      .map((o) => o.trim())
      .filter((o) => o.length > 0);

    for (const origin of normalized) {
      OriginAllowlist.assertValidPattern(origin);
    }

    // Dedupe, freeze for immutability.
    this.origins = Object.freeze(Array.from(new Set(normalized)));
  }

  static create(origins: string[] = []): OriginAllowlist {
    return new OriginAllowlist(origins);
  }

  static fromArray(origins: string[]): OriginAllowlist {
    return new OriginAllowlist(origins);
  }

  private static assertValidPattern(pattern: string): void {
    if (pattern === '*') {
      throw new DomainError('OriginAllowlist may not contain the global "*" wildcard', "ORIGINALLOWLIST_MAY_NOT_CONTAIN_THE_GLOBAL_WILDCARD");
    }
    // Must look like an origin: scheme://host[:port], wildcards permitted in host/port.
    const originLike = /^https?:\/\/[A-Za-z0-9.*_-]+(:(\d+|\*))?$/;
    if (!originLike.test(pattern)) {
      throw new DomainError(`Invalid origin pattern in allowlist: "${pattern}"`, "INVALID_ORIGIN_PATTERN_IN_ALLOWLIST");
    }
  }

  /**
   * Whether a concrete request Origin header value matches any allowlist entry.
   * Wildcards are matched by turning the pattern into a strict regex.
   */
  matches(origin: string): boolean {
    if (!origin) {
      return false;
    }
    return this.origins.some((pattern) => OriginAllowlist.patternMatches(pattern, origin));
  }

  private static patternMatches(pattern: string, origin: string): boolean {
    if (pattern === origin) {
      return true;
    }
    if (!pattern.includes('*')) {
      return false;
    }
    // Escape regex metacharacters, then turn "*" into a bounded segment matcher.
    const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
    const regexBody = escaped.replace(/\*/g, '[A-Za-z0-9-]+');
    const regex = new RegExp(`^${regexBody}$`);
    return regex.test(origin);
  }

  toArray(): string[] {
    return [...this.origins];
  }

  isEmpty(): boolean {
    return this.origins.length === 0;
  }

  get size(): number {
    return this.origins.length;
  }
}
