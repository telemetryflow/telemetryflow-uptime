import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException, Logger } from "@nestjs/common";
import { UpdateAtlasConnectionCommand } from "./update-atlas-connection.command";
import {
  ATLAS_CONNECTION_REPOSITORY,
  IAtlasConnectionRepository,
} from "../../domain/repositories/atlas-connection.repository.interface";
import { AtlasEncryptionService } from "../../infrastructure/encryption/AtlasEncryptionService";

@CommandHandler(UpdateAtlasConnectionCommand)
export class UpdateAtlasConnectionHandler
  implements ICommandHandler<UpdateAtlasConnectionCommand, any>
{
  private readonly logger = new Logger(UpdateAtlasConnectionHandler.name);

  constructor(
    @Inject(ATLAS_CONNECTION_REPOSITORY)
    private readonly connectionRepo: IAtlasConnectionRepository,
    private readonly encryption: AtlasEncryptionService,
  ) {}

  async execute(command: UpdateAtlasConnectionCommand): Promise<any> {
    const { id, orgId } = command;

    // 1. Find existing connection
    const existing = await this.connectionRepo.findById(id, orgId);
    if (!existing) {
      throw new NotFoundException(`Atlas connection '${id}' not found`);
    }

    // 2. Build update data
    const updateData: Record<string, any> = {};

    if (command.name !== undefined) updateData.name = command.name;
    if (command.publicKey !== undefined) updateData.publicKey = command.publicKey;
    if (command.status !== undefined) updateData.status = command.status;
    if (command.collectionInterval !== undefined) {
      updateData.collectionInterval = command.collectionInterval;
    }
    if (command.groupId !== undefined) updateData.atlasGroupId = command.groupId;

    // 3. Re-encrypt private key if provided
    if (command.privateKey) {
      updateData.encryptedPrivateKey = this.encryption.encrypt(command.privateKey);
    }

    // 4. Persist update
    const updated = await this.connectionRepo.update(id, orgId, updateData);

    this.logger.log(`Updated Atlas connection '${id}'`);

    return updated;
  }
}
