import { Injectable } from '@nestjs/common';
import { ISecretProvider } from '../interfaces/secret-provider.interface';

/**
 * Default secret provider — reads from `process.env`.
 *
 * An empty string is treated as "absent" (returns `undefined`) so an
 * unconfigured env var behaves the same as a missing one.
 */
@Injectable()
export class EnvSecretProvider implements ISecretProvider {
  readonly name = 'env';

  async get(key: string): Promise<string | undefined> {
    const value = process.env[key];
    return value === undefined || value === '' ? undefined : value;
  }
}
