/**
 * DeregisterInstance Command
 *
 * Soft-deletes a PostgreSQL database instance.
 * The handler marks the aggregate as deregistered and publishes
 * the InstanceDeregistered event.
 */

export class DeregisterInstanceCommand {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
  ) {}
}
