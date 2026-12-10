export class GetDashboardQuery {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
  ) {}
}

export class GetDashboardByTokenQuery {
  constructor(
    public readonly token: string,
  ) {}
}
