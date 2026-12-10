import { TriggerType } from "../../domain/value-objects/TriggerType";

export class GenerateRemediationPlanCommand {
  constructor(
    public readonly payload: {
      organizationId: string;
      workspaceId?: string;
      triggerType: TriggerType | string;
      triggerSourceId?: string;
      triggerContext?: Record<string, unknown>;
      notifyOnCreate?: boolean;
    },
  ) {}
}
