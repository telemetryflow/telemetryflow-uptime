export class CreateRumAppCommand {
  constructor(
    public readonly organizationId: string,
    public readonly name: string,
    public readonly origins: string[],
    public readonly samplingHeadRate: number | undefined,
    public readonly createdBy: string | undefined,
  ) {}
}
