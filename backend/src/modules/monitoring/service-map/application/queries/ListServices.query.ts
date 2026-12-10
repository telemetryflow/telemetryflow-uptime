import { ServiceType, ServiceStatus } from "../../domain/aggregates/Service";

export class ListServicesQuery {
  constructor(
    public readonly organizationId: string,
    public readonly type?: ServiceType,
    public readonly status?: ServiceStatus,
    public readonly namespace?: string,
    public readonly environment?: string,
  ) {}
}
