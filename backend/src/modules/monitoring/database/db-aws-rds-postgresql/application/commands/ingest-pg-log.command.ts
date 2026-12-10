export class IngestPgLogCommand {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
  ) {}
}
