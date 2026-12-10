export class GetEventsQuery {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly eventCategory?: string,
    public readonly timeStart?: Date,
    public readonly timeEnd?: Date,
    public readonly page?: number,
    public readonly limit?: number,
  ) {}
}
