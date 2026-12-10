/**
 * GetStreams Query
 *
 * Retrieves stream-level metrics for a NATS JetStream instance.
 * Streams are the persistence layer — each has subjects, replicas, and a retention policy.
 */
export class GetStreamsQuery {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly from: Date,
    public readonly to: Date,
    public readonly step?: number,
  ) {}
}
