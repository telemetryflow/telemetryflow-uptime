export class DeleteClickHouseInstanceCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
  ) {}
}
