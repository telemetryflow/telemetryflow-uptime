import { Injectable, Logger, Inject } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { CLOUD_ACCOUNT_REPOSITORY, type ICloudAccountRepository } from "../../domain/repositories/ICloudAccountRepository";
import { COST_DATA_REPOSITORY, type ICostDataRepository } from "../../domain/repositories/ICostDataRepository";
import { ALERT_INSTANCE_REPOSITORY, type IAlertInstanceRepository } from "@/modules/alerting/domain/repositories/IAlertInstanceRepository";
import { AlertInstance } from "@/modules/alerting/domain/aggregates/AlertInstance";
import { AlertSeverity } from "@/modules/alerting/domain/value-objects";
import { CloudCostAdapterFactory } from "../adapters/CloudCostAdapterFactory";
import { LLMEncryptionService } from "@/modules/llm/application/services/EncryptionService";

@Injectable()
export class CostSyncScheduler {
  private readonly logger = new Logger(CostSyncScheduler.name);
  private running = false;

  constructor(
    @Inject(CLOUD_ACCOUNT_REPOSITORY) private readonly accountRepo: ICloudAccountRepository,
    @Inject(COST_DATA_REPOSITORY) private readonly costDataRepo: ICostDataRepository,
    @Inject(ALERT_INSTANCE_REPOSITORY) private readonly alertRepo: IAlertInstanceRepository,
    private readonly adapterFactory: CloudCostAdapterFactory,
    private readonly encryption: LLMEncryptionService,
  ) {}

  @Cron(CronExpression.EVERY_6_HOURS)
  async syncAll(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      const accounts = await this.accountRepo.findEnabled();
      this.logger.log(`CostSync: syncing ${accounts.length} enabled accounts`);

      for (const account of accounts) {
        await this.syncAccount(account);
      }
    } finally {
      this.running = false;
    }
  }

  private async syncAccount(account: any): Promise<void> {
    try {
      account.markSyncing();
      await this.accountRepo.update(account);

      const decryptedStr = await this.encryption.decrypt(account.credentials.encrypted);
      const credentials = JSON.parse(decryptedStr);
      const adapter = this.adapterFactory.getAdapter(account.provider);

      const to = new Date();
      const from = new Date();
      from.setDate(from.getDate() - 1);

      const items = await adapter.fetchCostData(
        { id: account.id, credentials, config: account.syncConfig },
        { from, to },
      );

      const lineItems = items.map((item: any) => ({ ...item, cloudAccountId: account.id }));
      await this.costDataRepo.insert(lineItems);

      account.markSynced();
      await this.accountRepo.update(account);
      this.logger.debug(`CostSync: synced ${items.length} items for account ${account.id}`);
    } catch (err: any) {
      this.logger.warn(`CostSync failed for account ${account.id}: ${err.message}`);
      account.markError(err.message);
      await this.accountRepo.update(account);

      if (account.consecutiveSyncFailures >= 3) {
        await this.createSyncFailureAlert(account, err.message);
      }
    }
  }

  private async createSyncFailureAlert(account: any, errorMessage: string): Promise<void> {
    try {
      const fingerprint = `cost-sync-fail:${account.organizationId}:${account.id}`;
      const existing = await this.alertRepo.findByFingerprint(fingerprint);
      if (existing) return;

      const alert = AlertInstance.create({
        alertRuleId: "cost-sync-failure",
        organizationId: account.organizationId,
        severity: AlertSeverity.WARNING,
        title: `Cloud Sync Failed: ${account.name}`,
        description: `Provider ${account.provider} account has failed to sync ${account.consecutiveSyncFailures} consecutive times. Error: ${errorMessage}`,
        currentValue: account.consecutiveSyncFailures,
        threshold: 3,
        labels: { provider: account.provider, account_id: account.id, signal_type: "cost" },
        annotations: { account_name: account.name, last_error: errorMessage },
      });

      await this.alertRepo.save(alert);
    } catch (e: any) {
      this.logger.warn(`Failed to create sync failure alert: ${e.message}`);
    }
  }
}
