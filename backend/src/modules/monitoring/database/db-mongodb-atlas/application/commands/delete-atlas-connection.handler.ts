import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException, Logger } from "@nestjs/common";
import { DeleteAtlasConnectionCommand } from "./delete-atlas-connection.command";
import {
  ATLAS_CONNECTION_REPOSITORY,
  IAtlasConnectionRepository,
} from "../../domain/repositories/atlas-connection.repository.interface";
import {
  ATLAS_COLLECTION_SCHEDULE_REPOSITORY,
  IAtlasCollectionScheduleRepository,
} from "../../domain/repositories/atlas-collection-schedule.repository.interface";

@CommandHandler(DeleteAtlasConnectionCommand)
export class DeleteAtlasConnectionHandler
  implements ICommandHandler<DeleteAtlasConnectionCommand, void>
{
  private readonly logger = new Logger(DeleteAtlasConnectionHandler.name);

  constructor(
    @Inject(ATLAS_CONNECTION_REPOSITORY)
    private readonly connectionRepo: IAtlasConnectionRepository,
    @Inject(ATLAS_COLLECTION_SCHEDULE_REPOSITORY)
    private readonly scheduleRepo: IAtlasCollectionScheduleRepository,
  ) {}

  async execute(command: DeleteAtlasConnectionCommand): Promise<void> {
    const { id, orgId } = command;

    // 1. Verify connection exists
    const existing = await this.connectionRepo.findById(id, orgId);
    if (!existing) {
      throw new NotFoundException(`Atlas connection '${id}' not found`);
    }

    // 2. Deactivate all collection schedules for this connection
    await this.scheduleRepo.deactivateByConnection(id);

    // 3. Soft-delete the connection
    await this.connectionRepo.softDelete(id, orgId);

    this.logger.log(`Soft-deleted Atlas connection '${id}' and deactivated schedules`);
  }
}
