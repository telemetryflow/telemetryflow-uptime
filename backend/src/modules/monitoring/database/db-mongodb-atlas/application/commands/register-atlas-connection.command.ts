/**
 * RegisterAtlasConnection Command
 *
 * Registers a new MongoDB Atlas connection with encrypted credentials.
 * The handler validates uniqueness, encrypts the private API key,
 * persists the connection entity, and publishes a domain event.
 */

export class RegisterAtlasConnectionCommand {
  constructor(
    public readonly orgId: string,
    public readonly workspaceId: string,
    public readonly name: string,
    public readonly publicKey: string,
    public readonly privateKey: string,
    public readonly groupId: string,
    public readonly orgIdAtlas?: string,
    public readonly collectionInterval?: number,
  ) {}
}
