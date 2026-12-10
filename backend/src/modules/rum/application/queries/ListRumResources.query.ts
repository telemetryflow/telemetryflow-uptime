export class ListRumResourcesQuery {
  constructor(
    public readonly organizationId: string,
    public readonly page: number = 1,
    public readonly pageSize: number = 20,
    public readonly from?: string,
    public readonly to?: string,
    public readonly appId?: string,
    public readonly sessionId?: string,
    public readonly viewId?: string,
    public readonly statusCode?: number,
  ) {}
}
