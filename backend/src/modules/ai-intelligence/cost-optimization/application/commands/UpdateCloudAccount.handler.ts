import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import { UpdateCloudAccountCommand } from "./UpdateCloudAccount.command";
import { CLOUD_ACCOUNT_REPOSITORY, type ICloudAccountRepository } from "../../domain/repositories/ICloudAccountRepository";
import { LLMEncryptionService } from "@/modules/llm/application/services/EncryptionService";
import { CloudAccountDto, toCloudAccountDto } from "../dto/CloudAccount.dto";

@CommandHandler(UpdateCloudAccountCommand)
export class UpdateCloudAccountHandler implements ICommandHandler<UpdateCloudAccountCommand> {
  constructor(
    @Inject(CLOUD_ACCOUNT_REPOSITORY) private readonly repo: ICloudAccountRepository,
    private readonly encryption: LLMEncryptionService,
  ) {}

  async execute(cmd: UpdateCloudAccountCommand): Promise<CloudAccountDto> {
    const account = await this.repo.findById(cmd.id, cmd.organizationId);
    if (!account) throw new NotFoundException("Cloud account not found");

    account.update({ name: cmd.name, accountIdentifier: cmd.accountIdentifier, syncConfig: cmd.syncConfig });
    if (cmd.isEnabled !== undefined) {
      cmd.isEnabled ? account.enable() : account.disable();
    }
    if (cmd.credentials) {
      // Re-encrypt on rotation (AES-256-GCM); plaintext never persisted.
      const encrypted = this.encryption.encrypt(JSON.stringify(cmd.credentials));
      account.updateCredentials({ encrypted }, cmd.syncConfig);
    }
    const updated = await this.repo.update(account);
    // Never return the encrypted credentials blob in the response.
    return toCloudAccountDto(updated);
  }
}
