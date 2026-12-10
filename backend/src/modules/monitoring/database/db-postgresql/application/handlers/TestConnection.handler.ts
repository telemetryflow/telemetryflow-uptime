import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Logger } from '@nestjs/common';
import { TestConnectionCommand } from '../commands/TestConnection.command';

export interface TestConnectionResult {
  success: boolean;
  version?: string;
  error?: string;
}

@CommandHandler(TestConnectionCommand)
export class TestConnectionHandler
  implements ICommandHandler<TestConnectionCommand, TestConnectionResult>
{
  private readonly logger = new Logger(TestConnectionHandler.name);

  async execute(command: TestConnectionCommand): Promise<TestConnectionResult> {
    // We use a dynamic import to avoid bundling `pg` at module-load time.
    // This also ensures the dependency is optional — if `pg` is not installed
    // the test-connection feature gracefully reports failure.
    let pg: typeof import('pg') | null = null;
    try {
      pg = await import('pg');
    } catch {
      this.logger.error(
        'The "pg" package is not installed. Install it to enable connection testing.',
      );
      return {
        success: false,
        error:
          'The "pg" package is not installed. Install it to enable connection testing.',
      };
    }

    const sslConfig =
      command.sslmode && command.sslmode !== 'disable'
        ? {
            ssl: {
              rejectUnauthorized:
                command.sslmode === 'verify-ca' ||
                command.sslmode === 'verify-full',
            },
          }
        : {};

    const client = new pg.Client({
      host: command.host,
      port: command.port,
      user: command.user,
      password: command.password,
      database: command.dbname ?? 'postgres',
      connectionTimeoutMillis: 10000,
      ...sslConfig,
    });

    try {
      await client.connect();

      const versionResult = await client.query('SHOW server_version');
      const version = versionResult.rows?.[0]?.server_version ?? 'unknown';

      await client.query('SELECT 1');

      this.logger.log(
        `Test connection successful to ${command.host}:${command.port} (PG ${version})`,
      );

      return { success: true, version };
    } catch (error) {
      const message = (error as Error).message;
      this.logger.warn(
        `Test connection failed to ${command.host}:${command.port}: ${message}`,
      );
      return { success: false, error: message };
    } finally {
      try {
        await client.end();
      } catch {
        // ignore close errors
      }
    }
  }
}
