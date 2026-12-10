export class SqliteIntegrityFailedEvent {
  constructor(
    public readonly databaseId: string,
    public readonly checkType: string,
    public readonly message: string,
    public readonly organizationId: string,
  ) {}
}
