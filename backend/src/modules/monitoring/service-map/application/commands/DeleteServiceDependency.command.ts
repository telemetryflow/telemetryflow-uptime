export class DeleteServiceDependencyCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
  ) {}
}
