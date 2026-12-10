export class ListRumAppsQuery {
  constructor(
    public readonly organizationId: string,
    public readonly page: number = 1,
    public readonly pageSize: number = 20,
    public readonly isActive?: boolean,
    public readonly search?: string,
  ) {}
}
