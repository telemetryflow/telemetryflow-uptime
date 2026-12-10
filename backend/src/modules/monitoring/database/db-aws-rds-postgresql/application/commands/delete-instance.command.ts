export class DeleteInstanceCommand {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
  ) {}
}
