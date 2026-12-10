/**
 * UpdateAtlasConnection Command
 *
 * Updates an existing MongoDB Atlas connection.
 * If the private key is provided, it will be re-encrypted.
 */

export class UpdateAtlasConnectionCommand {
  constructor(
    public readonly id: string,
    public readonly orgId: string,
    public readonly name?: string,
    public readonly publicKey?: string,
    public readonly privateKey?: string,
    public readonly groupId?: string,
    public readonly collectionInterval?: number,
    public readonly status?: string,
  ) {}
}
