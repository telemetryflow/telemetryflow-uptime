export class UpdateCockroachdbInstanceCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
    public readonly name?: string,
    public readonly host?: string,
    public readonly sqlPort?: number,
    public readonly adminPort?: number,
    public readonly clusterId?: string,
    public readonly description?: string,
    public readonly metadata?: Record<string, unknown>,
  ) {}
}
