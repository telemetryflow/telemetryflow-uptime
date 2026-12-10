import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  ISecretProvider,
  SECRET_PROVIDER,
} from './interfaces/secret-provider.interface';

const DEFAULT_TTL_MS = 5 * 60 * 1000; // 5 minutes

// `${SECRET:KEY}` or `secret://KEY` reference forms embedded in config strings.
const SECRET_REF = /^(?:\$\{SECRET:([^}]+)\}|secret:\/\/(.+))$/;

/**
 * SecretsService — the ONE way application code resolves a secret.
 *
 * Wraps the configured provider (env by default, aws-ssm when opted in) with a
 * short-lived in-process cache. Components ask for a secret by key and never
 * hardcode a credential; the `SECRETS_PROVIDER` flag decides the backend.
 */
@Injectable()
export class SecretsService {
  private readonly logger = new Logger(SecretsService.name);
  private readonly cache = new Map<string, { value?: string; at: number }>();
  private readonly ttlMs =
    Number(process.env.SECRETS_CACHE_TTL_MS) || DEFAULT_TTL_MS;

  constructor(
    @Inject(SECRET_PROVIDER) private readonly provider: ISecretProvider,
  ) {
    this.logger.log(`Secrets provider: ${provider.name}`);
  }

  /** Which backend is active (`env`, `aws-ssm`, …). */
  get providerName(): string {
    return this.provider.name;
  }

  /** Resolve a secret by key, returning `fallback` (default `undefined`) when absent. */
  async get(key: string, fallback?: string): Promise<string | undefined> {
    const cached = this.cache.get(key);
    if (cached && Date.now() - cached.at < this.ttlMs) {
      return cached.value ?? fallback;
    }
    const value = await this.provider.get(key);
    this.cache.set(key, { value, at: Date.now() });
    return value ?? fallback;
  }

  /** Resolve a secret that MUST be present — throws a clear error otherwise. */
  async require(key: string): Promise<string> {
    const value = await this.get(key);
    if (value === undefined) {
      throw new Error(
        `Required secret '${key}' is not configured (provider=${this.provider.name}).`,
      );
    }
    return value;
  }

  /**
   * Resolve a config value that MAY be a secret reference. A plain string is
   * returned as-is; `${SECRET:KEY}` / `secret://KEY` is looked up via the
   * provider. Lets config carry references instead of raw secrets.
   */
  async resolve(ref: string | undefined): Promise<string | undefined> {
    if (!ref) return undefined;
    const match = SECRET_REF.exec(ref.trim());
    if (!match) return ref;
    const key = (match[1] ?? match[2]).trim();
    return this.get(key);
  }

  /** Drop cached values (e.g. after a secret rotation). */
  clearCache(): void {
    this.cache.clear();
  }
}
