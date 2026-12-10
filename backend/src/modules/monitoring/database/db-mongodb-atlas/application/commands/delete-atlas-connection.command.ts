/**
 * DeleteAtlasConnection Command
 *
 * Soft-deletes an Atlas connection and deactivates all associated schedules.
 */

export class DeleteAtlasConnectionCommand {
  constructor(
    public readonly id: string,
    public readonly orgId: string,
  ) {}
}
