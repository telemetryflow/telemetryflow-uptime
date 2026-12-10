import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException, Logger } from "@nestjs/common";
import { TriggerCostSyncCommand } from "./TriggerCostSync.command";
import { CLOUD_ACCOUNT_REPOSITORY, type ICloudAccountRepository } from "../../domain/repositories/ICloudAccountRepository";
import { COST_DATA_REPOSITORY, type ICostDataRepository } from "../../domain/repositories/ICostDataRepository";
import { CloudCostAdapterFactory } from "../../infrastructure/adapters/CloudCostAdapterFactory";
import { LLMEncryptionService } from "@/modules/llm/application/services/EncryptionService";

@CommandHandler(TriggerCostSyncCommand)
export class TriggerCostSyncHandler implements ICommandHandler<TriggerCostSyncCommand> {
  private readonly logger = new Logger(TriggerCostSyncHandler.name);

  constructor(
    @Inject(CLOUD_ACCOUNT_REPOSITORY) private readonly accountRepo: ICloudAccountRepository,
    @Inject(COST_DATA_REPOSITORY) private readonly costDataRepo: ICostDataRepository,
    private readonly adapterFactory: CloudCostAdapterFactory,
    private readonly encryption: LLMEncryptionService,
  ) {}

  async execute(cmd: TriggerCostSyncCommand): Promise<{ synced: number }> {
    const account = await this.accountRepo.findById(cmd.id, cmd.organizationId);
    if (!account) throw new NotFoundException("Cloud account not found");

    account.markSyncing();
    await this.accountRepo.update(account);

    try {
      const decryptedStr = await this.encryption.decrypt(account.credentials.encrypted);
      const credentials = JSON.parse(decryptedStr);
      const adapter = this.adapterFactory.getAdapter(account.provider);

      const to = new Date();
      const from = new Date();
      from.setDate(from.getDate() - 30);

      const items = await adapter.fetchCostData(
        { id: account.id, credentials, config: account.syncConfig },
        { from, to },
      );

      const lineItems = items.map((item) => ({ ...item, cloudAccountId: account.id }));
      await this.costDataRepo.insert(lineItems);

      account.markSynced();
      await this.accountRepo.update(account);
      return { synced: items.length };
    } catch (err: any) {
      this.logger.error(`Cost sync failed for account ${account.id}: ${err.message}`);
      account.markError(err.message);
      await this.accountRepo.update(account);
      throw err;
    }
  }
}
