export class UpdateClusterCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
    public readonly name?: string,
    public readonly displayName?: string,
    public readonly apiServerUrl?: string,
    public readonly version?: string,
    public readonly region?: string,
    public readonly labels?: Record<string, string>,
    public readonly annotations?: Record<string, string>,
    /** When provided, rebind the cluster to a different API Key (pass null to unbind) */
    public readonly apiKeyId?: string | null,
  ) {}
}
