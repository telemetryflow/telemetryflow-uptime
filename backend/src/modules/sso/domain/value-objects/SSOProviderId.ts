import { DomainError } from "@/shared/errors";
const VALID_PROVIDERS = [
  'google',
  'github',
  'microsoft',
  'facebook',
  'twitter',
  'linkedin',
  'okta',
  'auth0',
  'saml',
  'oidc',
] as const;

export type SSOProviderType = (typeof VALID_PROVIDERS)[number] | string;

export class SSOProviderId {
  private readonly _value: string;

  private constructor(value: string) {
    this._value = value;
  }

  static create(value: string): SSOProviderId {
    if (!value || value.trim().length === 0) {
      throw new DomainError('SSO provider ID cannot be empty', "SSO_PROVIDER_ID_CANNOT_BE_EMPTY");
    }
    if (value.trim().length > 50) {
      throw new DomainError('SSO provider ID must not exceed 50 characters', "SSO_PROVIDER_ID_MUST_NOT_EXCEED_50_CHARACTERS");
    }
    return new SSOProviderId(value.trim().toLowerCase());
  }

  static reconstitute(value: string): SSOProviderId {
    return new SSOProviderId(value);
  }

  get value(): string {
    return this._value;
  }

  equals(other: SSOProviderId): boolean {
    return this._value === other._value;
  }

  toString(): string {
    return this._value;
  }
}
