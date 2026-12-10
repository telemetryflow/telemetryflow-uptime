export class DeleteNodeCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
  ) {}
}
