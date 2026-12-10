export class GetCompressionStatsQuery {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
  ) {}
}
