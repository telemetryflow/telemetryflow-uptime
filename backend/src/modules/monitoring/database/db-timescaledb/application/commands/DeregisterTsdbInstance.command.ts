export class DeregisterTsdbInstanceCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
  ) {}
}
