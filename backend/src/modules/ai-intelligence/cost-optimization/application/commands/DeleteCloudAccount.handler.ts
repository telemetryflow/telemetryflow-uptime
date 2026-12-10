import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Inject } from "@nestjs/common";
import { DeleteCloudAccountCommand } from "./DeleteCloudAccount.command";
import { CLOUD_ACCOUNT_REPOSITORY, type ICloudAccountRepository } from "../../domain/repositories/ICloudAccountRepository";

@CommandHandler(DeleteCloudAccountCommand)
export class DeleteCloudAccountHandler implements ICommandHandler<DeleteCloudAccountCommand> {
  constructor(@Inject(CLOUD_ACCOUNT_REPOSITORY) private readonly repo: ICloudAccountRepository) {}

  async execute(cmd: DeleteCloudAccountCommand): Promise<void> {
    await this.repo.delete(cmd.id, cmd.organizationId);
  }
}
