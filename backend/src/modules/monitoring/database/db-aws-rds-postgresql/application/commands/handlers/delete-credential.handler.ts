import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Logger, NotFoundException, ConflictException } from '@nestjs/common';
import { DeleteCredentialCommand } from '../delete-credential.command';
import { AwsCredentialTypeOrmRepository } from '../../../infrastructure/persistence/typeorm/aws-credential.typeorm-repository';
import { RdsPostgresqlInstanceTypeOrmRepository } from '../../../infrastructure/persistence/typeorm/rds-postgresql-instance.typeorm-repository';

@CommandHandler(DeleteCredentialCommand)
export class DeleteCredentialHandler implements ICommandHandler<DeleteCredentialCommand> {
  private readonly logger = new Logger(DeleteCredentialHandler.name);

  constructor(
    private readonly credentialRepo: AwsCredentialTypeOrmRepository,
    private readonly instanceRepo: RdsPostgresqlInstanceTypeOrmRepository,
  ) {}

  async execute(command: DeleteCredentialCommand): Promise<{ deleted: boolean }> {
    try {
      const existing = await this.credentialRepo.findById(command.credentialId);

      if (!existing || existing.organizationId !== command.organizationId) {
        throw new NotFoundException(
          `Credential '${command.credentialId}' not found for this organization`,
        );
      }

      const activeInstances = await this.instanceRepo.findByCredentialId(command.credentialId);
      if (activeInstances.length > 0) {
        throw new ConflictException(
          `Cannot delete credential '${existing.credentialName}': ${activeInstances.length} instance(s) are still using it. Deregister instances first.`,
        );
      }

      await this.credentialRepo.delete(command.credentialId);

      this.logger.log(`Deleted credential '${existing.credentialName}' (id=${command.credentialId})`);

      return { deleted: true };
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof ConflictException) throw error;
      this.logger.error(
        `Failed to delete credential '${command.credentialId}': ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }
}
