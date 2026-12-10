import { ICommand } from "@nestjs/cqrs";

export class TriggerCostSyncCommand implements ICommand {
  constructor(public readonly id: string, public readonly organizationId: string) {}
}
