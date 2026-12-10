export class RecommendationGeneratedEvent {
  constructor(
    public readonly organizationId: string,
    public readonly count: number,
    public readonly estimatedTotalSavings: number,
    public readonly generatedAt: Date,
  ) {}
}
