import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { GetCredentialsQuery } from '../get-credentials.query';
import { AwsCredentialTypeOrmRepository } from '../../../infrastructure/persistence/typeorm/aws-credential.typeorm-repository';

@QueryHandler(GetCredentialsQuery)
export class GetCredentialsHandler implements IQueryHandler<GetCredentialsQuery> {
  constructor(
    private readonly credentialRepo: AwsCredentialTypeOrmRepository,
  ) {}

  async execute(query: GetCredentialsQuery) {
    const credentials = await this.credentialRepo.findByOrganization(query.organizationId);

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const start = (page - 1) * limit;
    const paged = credentials.slice(start, start + limit);

    const masked = paged.map((c) => ({
      id: c.id,
      credentialName: c.credentialName,
      accessKeyId: c.accessKeyId ? `${c.accessKeyId.slice(0, 4)}****` : null,
      encryptedSecretKey: undefined,
      roleArn: c.roleArn,
      externalId: c.externalId,
      awsRegion: c.awsRegion,
      isValid: c.isValid,
      lastValidatedAt: c.lastValidatedAt,
      organizationId: c.organizationId,
      workspaceId: c.workspaceId,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    }));

    return {
      credentials: masked,
      total: credentials.length,
      page,
      limit,
      totalPages: Math.ceil(credentials.length / limit),
    };
  }
}
