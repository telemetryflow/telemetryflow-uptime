export class GetHypertableChunksQuery {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly hypertableName?: string,
  ) {}
}
