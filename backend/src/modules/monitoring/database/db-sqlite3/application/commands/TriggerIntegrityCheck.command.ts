export class TriggerIntegrityCheckCommand {
  constructor(
    public readonly databaseId: string,
    public readonly organizationId: string,
    public readonly checkType: string,
  ) {}
}
