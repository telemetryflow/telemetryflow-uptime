import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Logger, NotFoundException } from '@nestjs/common';
import { ValidateCredentialCommand } from '../validate-credential.command';
import { AwsCredentialTypeOrmRepository } from '../../../infrastructure/persistence/typeorm/aws-credential.typeorm-repository';
import { CredentialEncryptionService } from '../../../infrastructure/encryption/credential-encryption.service';
import { StsService } from '../../../infrastructure/aws/sts.service';

@CommandHandler(ValidateCredentialCommand)
export class ValidateCredentialHandler implements ICommandHandler<ValidateCredentialCommand> {
  private readonly logger = new Logger(ValidateCredentialHandler.name);

  constructor(
    private readonly credentialRepo: AwsCredentialTypeOrmRepository,
    private readonly encryptionService: CredentialEncryptionService,
    private readonly stsService: StsService,
  ) {}

  async execute(command: ValidateCredentialCommand): Promise<{ isValid: boolean; accountId?: string; arn?: string }> {
    try {
      const existing = await this.credentialRepo.findById(command.credentialId);

      if (!existing || existing.organizationId !== command.organizationId) {
        throw new NotFoundException(
          `Credential '${command.credentialId}' not found for this organization`,
        );
      }

      const credentialConfig = {
        region: existing.awsRegion,
        accessKeyId: existing.accessKeyId,
        secretAccessKey: this.encryptionService.decrypt(existing.encryptedSecretAccessKey),
        roleArn: existing.roleArn,
        externalId: existing.externalId,
      };

      const result = await this.stsService.validateCredential(credentialConfig);

      if (result.isValid && result.accountId && result.arn) {
        existing.markValidated(result.accountId, result.arn);
      } else if (!result.isValid) {
        existing.markInvalid(result.error ?? 'Unknown validation error');
      }
      await this.credentialRepo.save(existing);

      this.logger.log(
        `Credential '${existing.credentialName}' validation result: ${result.isValid ? 'valid' : 'invalid'}`,
      );

      return result;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(
        `Failed to validate credential '${command.credentialId}': ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }
}
