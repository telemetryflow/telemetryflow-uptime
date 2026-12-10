export class TogglePredictionModelCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
    public readonly enabled: boolean,
  ) {}
}
