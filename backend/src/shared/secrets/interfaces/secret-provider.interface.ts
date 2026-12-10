/**
 * Secret provider abstraction.
 *
 * A SecretProvider resolves a secret *key* (e.g. `TFO_SMTP_PASSWORD`) to its
 * value from some backend. The backend is chosen by the `SECRETS_PROVIDER`
 * feature flag at startup — default `env` (process environment), with `aws-ssm`
 * (AWS SSM Parameter Store) as an opt-in backend. This lets a component ask the
 * platform for a secret WITHOUT ever hardcoding it, and without caring where the
 * secret physically lives.
 */
export const SECRET_PROVIDER = Symbol('SECRET_PROVIDER');

export interface ISecretProvider {
  /** Stable identifier for the backend (`env`, `aws-ssm`, …). */
  readonly name: string;

  /**
   * Resolve a single secret by key. MUST return `undefined` (never throw) when
   * the key is simply absent — callers decide whether an absent secret is fatal.
   */
  get(key: string): Promise<string | undefined>;
}
