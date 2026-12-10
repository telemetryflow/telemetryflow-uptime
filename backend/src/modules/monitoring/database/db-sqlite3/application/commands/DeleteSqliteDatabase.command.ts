export class DeleteSqliteDatabaseCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
  ) {}
}
