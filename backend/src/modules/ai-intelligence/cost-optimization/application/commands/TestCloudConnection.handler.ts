import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import { TestCloudConnectionCommand } from "./TestCloudConnection.command";
import { CLOUD_ACCOUNT_REPOSITORY, type ICloudAccountRepository } from "../../domain/repositories/ICloudAccountRepository";
import { CloudCostAdapterFactory } from "../../infrastructure/adapters/CloudCostAdapterFactory";
import { LLMEncryptionService } from "@/modules/llm/application/services/EncryptionService";

@CommandHandler(TestCloudConnectionCommand)
export class TestCloudConnectionHandler implements ICommandHandler<TestCloudConnectionCommand> {
  constructor(
    @Inject(CLOUD_ACCOUNT_REPOSITORY) private readonly repo: ICloudAccountRepository,
    private readonly adapterFactory: CloudCostAdapterFactory,
    private readonly encryption: LLMEncryptionService,
  ) {}

  async execute(cmd: TestCloudConnectionCommand): Promise<{ success: boolean; message?: string }> {
    const account = await this.repo.findById(cmd.id, cmd.organizationId);
    if (!account) throw new NotFoundException("Cloud account not found");

    const decryptedStr = await this.encryption.decrypt(account.credentials.encrypted);
    const credentials = JSON.parse(decryptedStr);
    const adapter = this.adapterFactory.getAdapter(account.provider);
    return adapter.testConnection(credentials);
  }
}
