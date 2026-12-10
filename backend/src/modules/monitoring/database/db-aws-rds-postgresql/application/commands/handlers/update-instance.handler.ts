import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Logger, NotFoundException } from '@nestjs/common';
import { UpdateInstanceCommand } from '../update-instance.command';
import { RdsPostgresqlInstanceTypeOrmRepository } from '../../../infrastructure/persistence/typeorm/rds-postgresql-instance.typeorm-repository';

@CommandHandler(UpdateInstanceCommand)
export class UpdateInstanceHandler implements ICommandHandler<UpdateInstanceCommand> {
  private readonly logger = new Logger(UpdateInstanceHandler.name);

  constructor(
    private readonly instanceRepo: RdsPostgresqlInstanceTypeOrmRepository,
  ) {}

  async execute(command: UpdateInstanceCommand): Promise<{ id: string }> {
    try {
      const existing = await this.instanceRepo.findById(command.instanceId);

      if (!existing || existing.organizationId !== command.organizationId) {
        throw new NotFoundException(
          `Instance '${command.instanceId}' not found for this organization`,
        );
      }

      if (command.displayName) {
        existing.displayName = command.displayName;
      }

      existing.updatedAt = new Date();

      const updated = await this.instanceRepo.save(existing);

      this.logger.log(
        `Updated RDS PostgreSQL instance '${existing.dbInstanceIdentifier}' (id=${updated.id})`,
      );

      return { id: updated.id };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(
        `Failed to update instance '${command.instanceId}': ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }
}
