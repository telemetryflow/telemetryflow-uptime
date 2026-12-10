import { DependencyType } from "../../domain/aggregates/ServiceDependency";

export class CreateServiceDependencyCommand {
  constructor(
    public readonly organizationId: string,
    public readonly sourceServiceId: string,
    public readonly targetServiceId: string,
    public readonly type: DependencyType,
    public readonly protocol?: string,
    public readonly metadata?: Record<string, unknown>,
  ) {}
}
