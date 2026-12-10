import { NatsCoreConnectionConfig } from '../../domain/aggregates/NatsCoreInstance';

/**
 * RegisterInstance Command
 *
 * Initiates registration of a new NATS Core instance.
 */
export class RegisterInstanceCommand {
  constructor(
    public readonly name: string,
    public readonly connectionConfig: NatsCoreConnectionConfig,
    public readonly organizationId: string,
    public readonly workspaceId: string | undefined,
    public readonly tenantId: string | undefined,
    public readonly metadata: Record<string, unknown> | undefined,
  ) {}
}
