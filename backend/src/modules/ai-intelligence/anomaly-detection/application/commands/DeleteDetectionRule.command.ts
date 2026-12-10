export class DeleteDetectionRuleCommand {
  constructor(
    readonly id: string,
    readonly organizationId: string,
  ) {}
}
