import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Inject } from "@nestjs/common";
import { randomUUID } from "crypto";
import { CreateCloudAccountCommand } from "./CreateCloudAccount.command";
import { CloudAccount } from "../../domain/aggregates/CloudAccount";
import { CLOUD_ACCOUNT_REPOSITORY, type ICloudAccountRepository } from "../../domain/repositories/ICloudAccountRepository";
import { LLMEncryptionService } from "@/modules/llm/application/services/EncryptionService";
import { CloudAccountDto, toCloudAccountDto } from "../dto/CloudAccount.dto";

@CommandHandler(CreateCloudAccountCommand)
export class CreateCloudAccountHandler implements ICommandHandler<CreateCloudAccountCommand> {
  constructor(
    @Inject(CLOUD_ACCOUNT_REPOSITORY)
    private readonly repo: ICloudAccountRepository,
    private readonly encryption: LLMEncryptionService,
  ) {}

  async execute(cmd: CreateCloudAccountCommand): Promise<CloudAccountDto> {
    // Provider credentials are encrypted at rest with AES-256-GCM (same service
    // as LLM API keys) and NEVER returned in the response.
    const encrypted = this.encryption.encrypt(JSON.stringify(cmd.credentials));
    const account = new CloudAccount({
      id: randomUUID(),
      organizationId: cmd.organizationId,
      workspaceId: cmd.workspaceId,
      name: cmd.name,
      provider: cmd.provider,
      accountIdentifier: cmd.accountIdentifier,
      credentials: { encrypted },
      syncConfig: cmd.syncConfig ?? {},
      status: "pending",
      consecutiveSyncFailures: 0,
      isEnabled: true,
    });
    const saved = await this.repo.save(account);
    return toCloudAccountDto(saved);
  }
}
