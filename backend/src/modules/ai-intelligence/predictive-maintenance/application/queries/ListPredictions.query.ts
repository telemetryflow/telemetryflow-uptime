export class ListPredictionsQuery {
  constructor(
    public readonly organizationId: string,
    public readonly page?: number,
    public readonly pageSize?: number,
    public readonly resourceType?: string,
    public readonly horizon?: string,
    public readonly from?: Date,
    public readonly to?: Date,
  ) {}
}
