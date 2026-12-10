import { ICommand } from "@nestjs/cqrs";

export class TestCloudConnectionCommand implements ICommand {
  constructor(public readonly id: string, public readonly organizationId: string) {}
}
