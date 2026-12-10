import { ConnectionConfigProps } from '../../domain/aggregates/QueueInstance';

/**
 * RegisterInstance Command
 *
 * Initiates registration of a new Confluent Kafka queueing instance.
 * The handler validates uniqueness, creates the aggregate, persists it,
 * and publishes domain events.
 */
export class RegisterInstanceCommand {
  constructor(
    public readonly name: string,
    public readonly connectionConfig: ConnectionConfigProps,
    public readonly organizationId: string,
    public readonly workspaceId: string | undefined,
    public readonly tenantId: string | undefined,
    public readonly metadata: Record<string, unknown> | undefined,
  ) {}
}
