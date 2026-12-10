export class ToggleDetectionRuleCommand {
  constructor(
    readonly id: string,
    readonly organizationId: string,
    readonly enabled: boolean,
  ) {}
}
