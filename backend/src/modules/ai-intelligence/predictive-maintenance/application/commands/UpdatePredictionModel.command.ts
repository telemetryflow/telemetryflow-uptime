export class UpdatePredictionModelCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
    public readonly name?: string,
    public readonly description?: string,
    public readonly algorithm?: string,
    public readonly horizons?: string[],
    public readonly lookbackMultiplier?: number,
    public readonly alertThreshold?: number,
    public readonly holtWintersConfig?: { alpha: number; beta: number; gamma: number },
    public readonly notificationChannelIds?: string[],
  ) {}
}
