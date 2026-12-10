export class UpdateClickHouseInstanceCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
    public readonly name?: string,
    public readonly host?: string,
    public readonly httpPort?: number,
    public readonly nativePort?: number,
    public readonly clusterName?: string,
    public readonly metadata?: Record<string, unknown>,
  ) {}
}
