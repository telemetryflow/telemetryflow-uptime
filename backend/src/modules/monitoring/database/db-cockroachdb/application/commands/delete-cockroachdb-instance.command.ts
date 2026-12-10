export class DeleteCockroachdbInstanceCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
  ) {}
}
