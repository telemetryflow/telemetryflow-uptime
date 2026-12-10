export class DeleteConnectionCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
  ) {}
}
