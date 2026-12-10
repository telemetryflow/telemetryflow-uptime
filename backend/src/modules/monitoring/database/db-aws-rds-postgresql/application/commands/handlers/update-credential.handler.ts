import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Logger, NotFoundException } from '@nestjs/common';
import { UpdateCredentialCommand } from '../update-credential.command';
import { AwsCredentialTypeOrmRepository } from '../../../infrastructure/persistence/typeorm/aws-credential.typeorm-repository';
import { CredentialEncryptionService } from '../../../infrastructure/encryption/credential-encryption.service';

@CommandHandler(UpdateCredentialCommand)
export class UpdateCredentialHandler implements ICommandHandler<UpdateCredentialCommand> {
  private readonly logger = new Logger(UpdateCredentialHandler.name);

  constructor(
    private readonly credentialRepo: AwsCredentialTypeOrmRepository,
    private readonly encryptionService: CredentialEncryptionService,
  ) {}

  async execute(command: UpdateCredentialCommand): Promise<{ id: string }> {
    try {
      const existing = await this.credentialRepo.findById(command.credentialId);

      if (!existing || existing.organizationId !== command.organizationId) {
        throw new NotFoundException(
          `Credential '${command.credentialId}' not found for this organization`,
        );
      }

      if (command.secretAccessKey) {
        const encryptedSecret = this.encryptionService.encrypt(command.secretAccessKey);
        existing.updateEncryptedSecret(encryptedSecret);
      }

      if (command.accessKeyId) {
        existing.accessKeyId = command.accessKeyId;
      }

      existing.update({
        credentialName: command.name ?? existing.credentialName,
        awsRegion: command.region ?? existing.awsRegion,
        roleArn: command.roleArn ?? existing.roleArn,
        externalId: command.externalId ?? existing.externalId,
      });

      existing.markInvalid('Updated — requires re-validation');
      await this.credentialRepo.save(existing);

      this.logger.log(`Updated credential '${existing.credentialName}' (id=${existing.id})`);

      return { id: existing.id };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(
        `Failed to update credential '${command.credentialId}': ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }
}
