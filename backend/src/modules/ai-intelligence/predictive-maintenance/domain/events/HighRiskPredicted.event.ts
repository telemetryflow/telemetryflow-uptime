export class HighRiskPredictedEvent {
  constructor(
    public readonly predictionModelId: string,
    public readonly organizationId: string,
    public readonly resourceType: string,
    public readonly resourceIdentifier: string,
    public readonly horizon: string,
    public readonly failureProbability: number,
    public readonly healthScore: number,
    public readonly healthStatus: string,
    public readonly timeToFailureSeconds: number | null,
    public readonly alertThreshold: number,
    public readonly notificationChannelIds: string[],
    public readonly evaluatedAt: Date,
  ) {}
}
