import { Injectable, Logger } from '@nestjs/common';
import { ISecretProvider } from '../interfaces/secret-provider.interface';

/**
 * AWS SSM Parameter Store secret provider (opt-in via `SECRETS_PROVIDER=aws-ssm`).
 *
 * Reads SecureString / String parameters. The AWS SDK is imported LAZILY so the
 * TFO monolith carries no hard dependency on `@aws-sdk/client-ssm` — the package
 * is only required when this provider is actually selected. This provider is the
 * reference implementation for the whitelabel refactor (that deployment runs
 * on EKS and uses Parameter Store + IRSA as its native secret store).
 *
 * Config:
 *   SECRETS_PROVIDER=aws-ssm       → select this provider
 *   SECRETS_SSM_PREFIX=/tfo/prod/  → prepended to every key (optional)
 *   AWS_REGION / AWS_DEFAULT_REGION
 *
 * Credentials come from the standard AWS provider chain (IRSA / instance role /
 * env) — never hardcoded here.
 */
@Injectable()
export class AwsSsmSecretProvider implements ISecretProvider {
  readonly name = 'aws-ssm';
  private readonly logger = new Logger(AwsSsmSecretProvider.name);
  private readonly prefix = process.env.SECRETS_SSM_PREFIX ?? '';
  private readonly region =
    process.env.AWS_REGION ?? process.env.AWS_DEFAULT_REGION;

  // Lazily-loaded SDK module + client (typed as unknown to avoid a build-time
  // dependency on @aws-sdk/client-ssm).
  private sdk?: {
    SSMClient: new (cfg: unknown) => { send: (cmd: unknown) => Promise<unknown> };
    GetParameterCommand: new (input: unknown) => unknown;
  };
  private client?: { send: (cmd: unknown) => Promise<unknown> };

  private async ensureClient(): Promise<void> {
    if (this.client) return;
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      this.sdk = (await import(
        // Non-static specifier keeps the type-checker from requiring the module.
        '@aws-sdk/client-ssm' as string
      )) as typeof this.sdk;
    } catch {
      throw new Error(
        "SECRETS_PROVIDER=aws-ssm requires '@aws-sdk/client-ssm'. " +
          'Install it (pnpm add @aws-sdk/client-ssm) or set SECRETS_PROVIDER=env.',
      );
    }
    this.client = new this.sdk!.SSMClient({ region: this.region });
  }

  private parameterName(key: string): string {
    return this.prefix ? `${this.prefix}${key}` : key;
  }

  async get(key: string): Promise<string | undefined> {
    await this.ensureClient();
    const name = this.parameterName(key);
    try {
      const command = new this.sdk!.GetParameterCommand({
        Name: name,
        WithDecryption: true,
      });
      const result = (await this.client!.send(command)) as {
        Parameter?: { Value?: string };
      };
      const value = result?.Parameter?.Value;
      return value === undefined || value === '' ? undefined : value;
    } catch (error: unknown) {
      // ParameterNotFound → absent secret (not an error).
      const name2 = (error as { name?: string })?.name;
      if (name2 === 'ParameterNotFound') return undefined;
      this.logger.error(
        `Failed to read SSM parameter '${name}': ${(error as Error)?.message ?? error}`,
      );
      throw error;
    }
  }
}
