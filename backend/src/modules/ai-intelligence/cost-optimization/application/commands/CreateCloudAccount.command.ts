import { ICommand } from "@nestjs/cqrs";

export class CreateCloudAccountCommand implements ICommand {
  constructor(
    public readonly organizationId: string,
    public readonly workspaceId: string | undefined,
    public readonly name: string,
    public readonly provider: string,
    public readonly accountIdentifier: string | undefined,
    public readonly credentials: Record<string, any>,
    public readonly syncConfig: Record<string, any>,
  ) {}
}
