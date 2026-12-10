export class ListInstancesQuery {
  constructor(
    public readonly orgId: string,
    public readonly page: number = 1,
    public readonly pageSize: number = 20,
    public readonly sortBy?: string,
    public readonly sortDir?: "ASC" | "DESC",
    public readonly filters?: {
      type?: string[];
      provider?: string[];
      status?: string[];
      environment?: string;
      search?: string;
      tags?: Record<string, string>;
    },
  ) {}
}
