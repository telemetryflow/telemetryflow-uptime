/**
 * GetFleetStreams Query
 *
 * Org-wide JetStream streams derived from per-stream metric labels.
 */

export class GetFleetStreamsQuery {
  constructor(
    public readonly organizationId: string,
  ) {}
}
