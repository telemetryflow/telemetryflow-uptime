import { Injectable } from "@nestjs/common";

/**
 * RunbookEngine — Phase 2 stub
 * Future: template-based plan generation using predefined runbooks.
 */
@Injectable()
export class RunbookEngineService {
  async getRunbookForTrigger(
    _triggerType: string,
    _metricName?: string,
  ): Promise<{ found: false }> {
    return { found: false };
  }
}
