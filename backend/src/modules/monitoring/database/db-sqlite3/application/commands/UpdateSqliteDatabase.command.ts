export class UpdateSqliteDatabaseCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
    public readonly name?: string,
    public readonly filePath?: string,
    public readonly fileSize?: number,
    public readonly journalMode?: string,
    public readonly pageCount?: number,
    public readonly pageSize?: number,
    public readonly utilizationPct?: number,
    public readonly metadata?: Record<string, unknown>,
  ) {}
}
