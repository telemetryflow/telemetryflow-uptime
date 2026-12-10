import { ICommand } from "@nestjs/cqrs";

export class DeleteCloudAccountCommand implements ICommand {
  constructor(public readonly id: string, public readonly organizationId: string) {}
}
