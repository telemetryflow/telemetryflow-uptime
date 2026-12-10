import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Logger, ConflictException } from '@nestjs/common';
import { CreateCredentialCommand } from '../create-credential.command';
import { AwsCredentialTypeOrmRepository } from '../../../infrastructure/persistence/typeorm/aws-credential.typeorm-repository';
import { CredentialEncryptionService } from '../../../infrastructure/encryption/credential-encryption.service';
import { StsService } from '../../../infrastructure/aws/sts.service';
import { AwsCredential } from '../../../domain/entities/aws-credential.entity';

@CommandHandler(CreateCredentialCommand)
export class CreateCredentialHandler implements ICommandHandler<CreateCredentialCommand> {
  private readonly logger = new Logger(CreateCredentialHandler.name);

  constructor(
    private readonly credentialRepo: AwsCredentialTypeOrmRepository,
    private readonly encryptionService: CredentialEncryptionService,
    private readonly stsService: StsService,
  ) {}

  async execute(command: CreateCredentialCommand): Promise<{ id: string }> {
    try {
      const existing = await this.credentialRepo.findByOrgAndName(
        command.organizationId,
        command.name,
      );

      if (existing) {
        throw new ConflictException(
          `Credential '${command.name}' already exists for this organization`,
        );
      }

      const encryptedSecret = command.secretAccessKey
        ? this.encryptionService.encrypt(command.secretAccessKey)
        : '';

      const credential = AwsCredential.register({
        organizationId: command.organizationId,
        workspaceId: command.workspaceId,
        credentialName: command.name,
        awsRegion: command.region,
        accessKeyId: command.accessKeyId ?? '',
        encryptedSecretAccessKey: encryptedSecret,
        roleArn: command.roleArn,
        externalId: command.externalId,
      });

      const saved = await this.credentialRepo.save(credential);

      try {
        const credentialConfig = {
          region: saved.awsRegion,
          accessKeyId: saved.accessKeyId,
          secretAccessKey: this.encryptionService.decrypt(saved.encryptedSecretAccessKey),
          roleArn: saved.roleArn,
          externalId: saved.externalId,
        };
        const result = await this.stsService.validateCredential(credentialConfig);
        if (result.isValid && result.accountId && result.arn) {
          saved.markValidated(result.accountId, result.arn);
          await this.credentialRepo.save(saved);
        }
        this.logger.log(`Credential '${command.name}' created and validated (id=${saved.id})`);
      } catch (validationError) {
        this.logger.warn(
          `Credential '${command.name}' created but validation failed: ${validationError.message}`,
        );
      }

      return { id: saved.id };
    } catch (error) {
      if (error instanceof ConflictException) throw error;
      this.logger.error(
        `Failed to create credential '${command.name}': ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }
}
