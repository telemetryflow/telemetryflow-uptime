export class CreateClickHouseInstanceCommand {
  constructor(
    public readonly organizationId: string,
    public readonly name: string,
    public readonly host: string,
    public readonly httpPort: number = 8123,
    public readonly nativePort: number = 9000,
    public readonly clusterName?: string,
    public readonly workspaceId?: string,
    public readonly tenantId?: string,
    public readonly metadata?: Record<string, unknown>,
  ) {}
}
