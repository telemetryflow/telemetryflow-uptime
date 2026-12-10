export class DeregisterVMCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
  ) {}
}
