export class ListDetectionRulesQuery {
  constructor(
    readonly organizationId: string,
    readonly page = 1,
    readonly pageSize = 20,
    readonly search?: string,
    readonly state?: string,
  ) {}
}
