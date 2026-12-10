export class BindApiKeyToClusterCommand {
  constructor(
    public readonly clusterId: string,
    public readonly organizationId: string,
    /**
     * DB UUID of the API Key to bind.
     * Pass null to unbind the current key.
     */
    public readonly apiKeyId: string | null,
  ) {}
}
