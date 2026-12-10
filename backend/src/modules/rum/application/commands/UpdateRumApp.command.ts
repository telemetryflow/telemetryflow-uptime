export class UpdateRumAppCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
    public readonly name: string | undefined,
    public readonly origins: string[] | undefined,
    public readonly samplingHeadRate: number | undefined,
  ) {}
}
