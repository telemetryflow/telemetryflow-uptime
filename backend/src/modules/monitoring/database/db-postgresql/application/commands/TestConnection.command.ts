/**
 * TestConnection Command
 *
 * Validates that a PostgreSQL connection can be established with the
 * provided credentials. Creates a temporary connection, runs SELECT 1
 * and SHOW server_version, then closes it.
 *
 * Returns { success: boolean; version?: string; error?: string }.
 */

export class TestConnectionCommand {
  constructor(
    public readonly host: string,
    public readonly port: number,
    public readonly user: string,
    public readonly password: string,
    public readonly dbname: string | undefined,
    public readonly sslmode: string | undefined,
  ) {}
}
