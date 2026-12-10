export class ListPredictionModelsQuery {
  constructor(
    public readonly organizationId: string,
    public readonly page?: number,
    public readonly pageSize?: number,
    public readonly search?: string,
    public readonly resourceType?: string,
  ) {}
}
