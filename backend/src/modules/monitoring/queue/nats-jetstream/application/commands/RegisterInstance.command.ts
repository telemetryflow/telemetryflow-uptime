import { NatsJetstreamConnectionConfig } from '../../domain/aggregates/NatsJetstreamInstance';

/**
 * RegisterInstance Command
 *
 * Initiates registration of a new NATS JetStream instance.
 */
export class RegisterInstanceCommand {
  constructor(
    public readonly name: string,
    public readonly connectionConfig: NatsJetstreamConnectionConfig,
    public readonly organizationId: string,
    public readonly workspaceId: string | undefined,
    public readonly tenantId: string | undefined,
    public readonly metadata: Record<string, unknown> | undefined,
  ) {}
}
