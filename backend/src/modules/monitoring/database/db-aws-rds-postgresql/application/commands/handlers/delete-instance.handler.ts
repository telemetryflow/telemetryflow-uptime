import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Logger, NotFoundException } from '@nestjs/common';
import { DeleteInstanceCommand } from '../delete-instance.command';
import { RdsPostgresqlInstanceTypeOrmRepository } from '../../../infrastructure/persistence/typeorm/rds-postgresql-instance.typeorm-repository';

@CommandHandler(DeleteInstanceCommand)
export class DeleteInstanceHandler implements ICommandHandler<DeleteInstanceCommand> {
  private readonly logger = new Logger(DeleteInstanceHandler.name);

  constructor(
    private readonly instanceRepo: RdsPostgresqlInstanceTypeOrmRepository,
  ) {}

  async execute(command: DeleteInstanceCommand): Promise<{ deleted: boolean }> {
    try {
      const existing = await this.instanceRepo.findById(command.instanceId);

      if (!existing || existing.organizationId !== command.organizationId) {
        throw new NotFoundException(
          `Instance '${command.instanceId}' not found for this organization`,
        );
      }

      await this.instanceRepo.delete(command.instanceId);

      this.logger.log(
        `Deleted RDS PostgreSQL instance '${existing.dbInstanceIdentifier}' (id=${command.instanceId})`,
      );

      return { deleted: true };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(
        `Failed to delete instance '${command.instanceId}': ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }
}
