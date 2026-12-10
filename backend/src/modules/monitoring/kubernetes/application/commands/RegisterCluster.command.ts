export class RegisterClusterCommand {
  constructor(
    public readonly name: string,
    public readonly organizationId: string,
    public readonly displayName?: string,
    public readonly apiServerUrl?: string,
    public readonly version?: string,
    public readonly provider?: string,
    public readonly region?: string,
    public readonly labels?: Record<string, string>,
    public readonly annotations?: Record<string, string>,
    public readonly workspaceId?: string,
    public readonly tenantId?: string,
    /** UUID of the API Key to bind at registration time (optional) */
    public readonly apiKeyId?: string,
  ) {}
}
