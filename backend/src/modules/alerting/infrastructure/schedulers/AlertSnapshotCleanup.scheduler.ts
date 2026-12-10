import { Injectable, Logger, Inject } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { AlertInstanceEntity } from "../entities/AlertInstance.entity";
import {
  ALERT_INSTANCE_REPOSITORY,
  IAlertInstanceRepository,
} from "../../domain";
import {
  ALERT_SNAPSHOT_SERVICE,
  IAlertSnapshotService,
} from "../services/AlertSnapshotService";

/**
 * Rolling snapshot retention sweeper.
 *
 * Runs daily, finds alert instances whose snapshot artifact is present and was
 * generated before the configured retention window (ALERT_SNAPSHOT_RETENTION_DAYS),
 * deletes the on-disk SVG, and marks the instance snapshot as cleaned so it can
 * be regenerated on demand when next requested.
 */
@Injectable()
export class AlertSnapshotCleanupScheduler {
  private readonly logger = new Logger(AlertSnapshotCleanupScheduler.name);

  constructor(
    @Inject(ALERT_INSTANCE_REPOSITORY)
    private readonly instanceRepository: IAlertInstanceRepository,
    @Inject(ALERT_SNAPSHOT_SERVICE)
    private readonly snapshotService: IAlertSnapshotService,
    @InjectRepository(AlertInstanceEntity)
    private readonly entityRepo: Repository<AlertInstanceEntity>,
  ) {}

  /**
   * Daily at 03:00 server time.
   */
  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async runDailyCleanup(): Promise<void> {
    await this.cleanup();
  }

  /**
   * Execute a cleanup pass. Returns the number of artifacts removed.
   * Exposed publicly so it can be triggered manually / from tests.
   */
  async cleanup(): Promise<number> {
    const retentionDays = this.snapshotService.getRetentionDays();
    const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);

    const stale = await this.instanceRepository.findSnapshotsOlderThan(cutoff);
    if (stale.length === 0) {
      this.logger.debug(`Snapshot cleanup: no stale artifacts older than ${retentionDays}d`);
      return 0;
    }

    let removed = 0;
    for (const instance of stale) {
      const orgId = instance.getOrganizationId();
      const instanceId = instance.getId();
      await this.snapshotService.remove({ organizationId: orgId, alertInstanceId: instanceId });
      instance.markSnapshotCleaned();
      await this.instanceRepository.save(instance);
      removed += 1;
    }

    this.logger.log(
      `Snapshot cleanup: removed ${removed} artifacts older than ${retentionDays}d`,
    );
    return removed;
  }
}
