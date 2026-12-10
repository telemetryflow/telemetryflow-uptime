import { ServiceType } from "../../domain/aggregates/Service";

export class UpdateServiceCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
    public readonly name?: string,
    public readonly type?: ServiceType,
    public readonly version?: string,
    public readonly description?: string,
    public readonly endpoint?: string,
    public readonly namespace?: string,
    public readonly environment?: string,
    public readonly tags?: string[],
    public readonly metadata?: Record<string, unknown>,
  ) {}
}
