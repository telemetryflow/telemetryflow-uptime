export class GetDeploymentQuery {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
  ) {}
}
