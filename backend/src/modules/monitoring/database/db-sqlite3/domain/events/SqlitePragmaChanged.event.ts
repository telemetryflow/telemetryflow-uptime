export class SqlitePragmaChangedEvent {
  constructor(
    public readonly databaseId: string,
    public readonly pragmaName: string,
    public readonly oldValue: string,
    public readonly newValue: string,
    public readonly organizationId: string,
  ) {}
}
