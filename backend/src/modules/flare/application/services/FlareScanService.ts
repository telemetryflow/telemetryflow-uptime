import { Inject, Injectable, Logger } from "@nestjs/common";
import {
  FLARE_REPOSITORY,
  IFlareRepository,
} from "../../domain/repositories/IFlareRepository";
import { FLARE_STATUS_QUARANTINED } from "../../domain/constants";
import { evaluateFlareIntegrity } from "../../domain/scan";

export interface FlareScanBatchResult {
  scanned: number;
  quarantined: number;
}

/**
 * The async scan worker's core: moves a stored flare `received → scanned`
 * (or `→ quarantined` when the stored bytes fail the integrity re-check). The
 * archive is never extracted (see evaluateFlareIntegrity). Driven by the
 * FlareMaintenanceScheduler; a future BullMQ processor could call `scanOne`
 * per enqueued flare id instead (see module notes).
 */
@Injectable()
export class FlareScanService {
  private readonly logger = new Logger(FlareScanService.name);

  constructor(
    @Inject(FLARE_REPOSITORY)
    private readonly repo: IFlareRepository,
  ) {}

  /** Scan one flare; returns its new status, or null if it no longer exists. */
  async scanOne(organizationId: string, id: string): Promise<string | null> {
    const archive = await this.repo.findArchive(organizationId, id);
    if (!archive) {
      return null;
    }
    const outcome = evaluateFlareIntegrity({
      archive: archive.archive,
      expectedSha256: archive.sha256,
      expectedSizeBytes: archive.sizeBytes,
    });
    await this.repo.updateStatus(organizationId, id, outcome.status);
    if (outcome.status === FLARE_STATUS_QUARANTINED) {
      this.logger.warn(
        `flare quarantined org=${organizationId} id=${id}: ${outcome.reason}`,
      );
    }
    return outcome.status;
  }

  /** Scan the oldest pending (`received`) flares, up to `limit`. */
  async scanPending(limit = 50): Promise<FlareScanBatchResult> {
    const pending = await this.repo.findPendingScan(limit);
    let scanned = 0;
    let quarantined = 0;
    for (const p of pending) {
      const status = await this.scanOne(p.organizationId, p.id);
      if (status === FLARE_STATUS_QUARANTINED) {
        quarantined++;
      } else if (status) {
        scanned++;
      }
    }
    return { scanned, quarantined };
  }
}
