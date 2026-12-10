import { ICommand } from "@nestjs/cqrs";

export class UpdateCloudAccountCommand implements ICommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
    public readonly name?: string,
    public readonly accountIdentifier?: string,
    public readonly credentials?: Record<string, any>,
    public readonly syncConfig?: Record<string, any>,
    public readonly isEnabled?: boolean,
  ) {}
}
