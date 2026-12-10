import { CommandHandler, ICommandHandler, EventBus } from "@nestjs/cqrs";
import { Inject, BadRequestException, Logger } from "@nestjs/common";
import { RegisterAtlasConnectionCommand } from "./register-atlas-connection.command";
import {
  ATLAS_CONNECTION_REPOSITORY,
  IAtlasConnectionRepository,
} from "../../domain/repositories/atlas-connection.repository.interface";
import { AtlasConnectionEntity } from "../../domain/entities/atlas-connection.entity";
import { AtlasEncryptionService } from "../../infrastructure/encryption/AtlasEncryptionService";

export class AtlasConnectionRegisteredEvent {
  constructor(
    public readonly connectionId: string,
    public readonly orgId: string,
    public readonly name: string,
    public readonly groupId: string,
  ) {}
}

@CommandHandler(RegisterAtlasConnectionCommand)
export class RegisterAtlasConnectionHandler
  implements ICommandHandler<RegisterAtlasConnectionCommand, AtlasConnectionEntity>
{
  private readonly logger = new Logger(RegisterAtlasConnectionHandler.name);

  constructor(
    @Inject(ATLAS_CONNECTION_REPOSITORY)
    private readonly connectionRepo: IAtlasConnectionRepository,
    private readonly encryption: AtlasEncryptionService,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: RegisterAtlasConnectionCommand): Promise<AtlasConnectionEntity> {
    // 1. Validate uniqueness: no duplicate name within the workspace
    const existing = await this.connectionRepo.findByWorkspace(
      command.orgId,
      command.workspaceId,
    );
    const duplicate = existing.find((c) => c.name === command.name);
    if (duplicate) {
      throw new BadRequestException(
        `An Atlas connection with name '${command.name}' already exists in this workspace`,
      );
    }

    // 2. Encrypt the private API key
    const encryptedPrivateKey = this.encryption.encrypt(command.privateKey);

    // 3. Create the connection entity
    const entity = new AtlasConnectionEntity();
    entity.organizationId = command.orgId;
    entity.workspaceId = command.workspaceId;
    entity.name = command.name;
    entity.publicKey = command.publicKey;
    entity.encryptedPrivateKey = encryptedPrivateKey;
    entity.atlasGroupId = command.groupId;
    entity.atlasOrgId = command.orgIdAtlas;
    entity.collectionInterval = command.collectionInterval ?? 300;
    entity.status = "active";
    entity.lastSyncAt = null;

    // 4. Persist
    const saved = await this.connectionRepo.save(entity);

    // 5. Publish domain event
    this.eventBus.publish(
      new AtlasConnectionRegisteredEvent(saved.id, command.orgId, command.name, command.groupId),
    );

    this.logger.log(
      `Registered Atlas connection '${command.name}' (id=${saved.id}) for group ${command.groupId}`,
    );

    return saved;
  }
}
