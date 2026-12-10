import { Inject, Injectable, Logger } from '@nestjs/common';

import {
  INetworkInfrastructureRepository,
  NETWORK_INFRASTRUCTURE_REPOSITORY,
} from '../../domain/repositories/INetworkInfrastructureRepository';

/**
 * Records device availability-state transitions into network_device_availability
 * whenever the Wave 2 sensor-rollup ingestion path detects a device up/down
 * change. Best-effort by design: a failure here is logged and swallowed so it
 * can NEVER break sensor ingestion.
 */
@Injectable()
export class AvailabilityRecorderService {
  private readonly logger = new Logger(AvailabilityRecorderService.name);

  constructor(
    @Inject(NETWORK_INFRASTRUCTURE_REPOSITORY)
    private readonly repo: INetworkInfrastructureRepository,
  ) {}

  /**
   * Persist one availability transition. `newStatus` is the rolled-up device
   * state (up | degraded | down | unknown). Reuses the ingestion path's existing
   * transition detection — this method is only called ON a real transition.
   */
  async recordTransition(
    organizationId: string,
    deviceId: string,
    newStatus: string,
    workspaceId?: string,
  ): Promise<void> {
    try {
      await this.repo.recordAvailabilityTransition({
        organizationId,
        deviceId,
        status: newStatus,
        workspaceId,
      });
    } catch (err: any) {
      this.logger.warn(
        `availability transition record failed (device=${deviceId}): ${err?.message}`,
      );
    }
  }
}
