export class GetPodDetailQuery {
  constructor(
    public readonly clusterId: string,
    public readonly podId: string,
    public readonly organizationId: string,
  ) {}
}
