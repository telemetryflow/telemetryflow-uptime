export class DeletePredictionModelCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
  ) {}
}
