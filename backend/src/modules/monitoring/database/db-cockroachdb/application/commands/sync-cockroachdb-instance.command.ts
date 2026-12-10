export class SyncCockroachdbInstanceCommand {
  constructor(
    public readonly organizationId: string,
    public readonly clusterId: string,
    public readonly name: string,
    public readonly host: string,
    public readonly sqlPort?: number,
    public readonly adminPort?: number,
    public readonly version?: string,
    public readonly nodes?: Record<string, unknown>,
    public readonly status?: string,
    public readonly metadata?: Record<string, unknown>,
  ) {}
}
