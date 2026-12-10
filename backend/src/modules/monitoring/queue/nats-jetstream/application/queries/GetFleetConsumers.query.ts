/**
 * GetFleetConsumers Query
 *
 * Org-wide JetStream consumers derived from per-consumer metric labels.
 */

export class GetFleetConsumersQuery {
  constructor(
    public readonly organizationId: string,
  ) {}
}
