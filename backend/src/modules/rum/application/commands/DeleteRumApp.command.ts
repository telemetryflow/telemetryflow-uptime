export class DeleteRumAppCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
  ) {}
}
