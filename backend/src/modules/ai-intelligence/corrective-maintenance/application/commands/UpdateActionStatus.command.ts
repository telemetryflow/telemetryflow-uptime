import { ActionStatus } from "../../domain/value-objects/ActionStatus";

export class UpdateActionStatusCommand {
  constructor(
    public readonly planId: string,
    public readonly actionId: string,
    public readonly organizationId: string,
    public readonly status: ActionStatus | string,
    public readonly failureReason?: string,
  ) {}
}
