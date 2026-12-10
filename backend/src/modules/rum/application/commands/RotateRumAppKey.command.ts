export class RotateRumAppKeyCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
    public readonly rotatedBy: string | undefined,
  ) {}
}
