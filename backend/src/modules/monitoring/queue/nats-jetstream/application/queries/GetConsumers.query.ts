/**
 * GetConsumers Query
 *
 * Retrieves consumer-level metrics for a NATS JetStream instance.
 * Consumers are durable or ephemeral subscribers with ack policies.
 */
export class GetConsumersQuery {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly from: Date,
    public readonly to: Date,
    public readonly step?: number,
  ) {}
}
