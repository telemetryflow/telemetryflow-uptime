export class PredictionEvaluatedEvent {
  constructor(
    public readonly predictionModelId: string,
    public readonly organizationId: string,
    public readonly resourceType: string,
    public readonly evaluatedAt: Date,
  ) {}
}
