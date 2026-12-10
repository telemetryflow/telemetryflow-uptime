export class AgentRegisterClusterCommand {
  constructor(
    public readonly name: string,
    public readonly organizationId: string,
    public readonly displayName?: string,
    public readonly apiServerUrl?: string,
    public readonly version?: string,
    public readonly provider?: string,
    public readonly region?: string,
    public readonly labels?: Record<string, string>,
    public readonly workspaceId?: string,
    public readonly tenantId?: string,
    /**
     * DB UUID of the API Key that submitted this request.
     * Extracted from req.apiKey.id by the controller — never from user input.
     * Auto-binds the cluster to the calling API key on create/update.
     */
    public readonly apiKeyId?: string,
  ) {}
}
