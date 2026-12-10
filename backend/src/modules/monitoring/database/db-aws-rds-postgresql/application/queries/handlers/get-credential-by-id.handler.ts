import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { NotFoundException } from '@nestjs/common';
import { GetCredentialByIdQuery } from '../get-credential-by-id.query';
import { AwsCredentialTypeOrmRepository } from '../../../infrastructure/persistence/typeorm/aws-credential.typeorm-repository';

@QueryHandler(GetCredentialByIdQuery)
export class GetCredentialByIdHandler implements IQueryHandler<GetCredentialByIdQuery> {
  constructor(
    private readonly credentialRepo: AwsCredentialTypeOrmRepository,
  ) {}

  async execute(query: GetCredentialByIdQuery) {
    const credential = await this.credentialRepo.findById(query.credentialId);

    if (!credential || credential.organizationId !== query.organizationId) {
      throw new NotFoundException(
        `Credential '${query.credentialId}' not found for this organization`,
      );
    }

    return {
      id: credential.id,
      credentialName: credential.credentialName,
      accessKeyId: credential.accessKeyId ? `${credential.accessKeyId.slice(0, 4)}****` : null,
      encryptedSecretKey: undefined,
      roleArn: credential.roleArn,
      externalId: credential.externalId,
      awsRegion: credential.awsRegion,
      isValid: credential.isValid,
      lastValidatedAt: credential.lastValidatedAt,
      awsAccountId: credential.awsAccountId,
      organizationId: credential.organizationId,
      workspaceId: credential.workspaceId,
      createdAt: credential.createdAt,
      updatedAt: credential.updatedAt,
    };
  }
}
