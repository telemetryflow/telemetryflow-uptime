import { Inject, Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  FLARE_REPOSITORY,
  IFlareRepository,
} from "../../domain/repositories/IFlareRepository";
import { DEFAULT_FLARE_RETENTION_DAYS } from "../../domain/constants";
import { flareRetentionCutoff } from "../../domain/retention";

export interface FlareRetentionResult {
  deleted: number;
  retentionDays: number;
}

/**
 * Soft-deletes flares older than `FLARE_RETENTION_DAYS` (default 30). Invoked by
 * the FlareMaintenanceScheduler; also callable directly (ops/tests).
 */
@Injectable()
export class FlareRetentionService {
  private readonly logger = new Logger(FlareRetentionService.name);

  constructor(
    @Inject(FLARE_REPOSITORY)
    private readonly repo: IFlareRepository,
    private readonly config: ConfigService,
  ) {}

  /** Configured retention window in days (`0` ⇒ retention disabled). */
  retentionDays(): number {
    const raw = this.config.get("FLARE_RETENTION_DAYS");
    const days = Number(raw ?? DEFAULT_FLARE_RETENTION_DAYS);
    return Number.isFinite(days) && days > 0 ? days : 0;
  }

  async enforce(now: Date = new Date()): Promise<FlareRetentionResult> {
    const retentionDays = this.retentionDays();
    if (retentionDays <= 0) {
      this.logger.debug("flare retention disabled (FLARE_RETENTION_DAYS<=0)");
      return { deleted: 0, retentionDays: 0 };
    }
    const cutoff = flareRetentionCutoff(now, retentionDays);
    const deleted = await this.repo.softDeleteOlderThan(cutoff);
    if (deleted > 0) {
      this.logger.log(
        `flare retention: soft-deleted ${deleted} flare(s) older than ${retentionDays}d`,
      );
    }
    return { deleted, retentionDays };
  }
}
