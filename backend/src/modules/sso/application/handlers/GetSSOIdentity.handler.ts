import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { Inject, Logger, NotFoundException } from '@nestjs/common';
import { GetSSOIdentityQuery } from '../queries/GetSSOIdentity.query';
import { SSOIdentity } from '../../domain/aggregates/SSOIdentity';
import { ISSOIdentityRepository } from '../../domain/repositories/ISSOIdentityRepository';

@QueryHandler(GetSSOIdentityQuery)
export class GetSSOIdentityHandler
  implements IQueryHandler<GetSSOIdentityQuery>
{
  private readonly logger = new Logger(GetSSOIdentityHandler.name);

  constructor(
    @Inject('ISSOIdentityRepository')
    private readonly repo: ISSOIdentityRepository,
  ) {}

  async execute(query: GetSSOIdentityQuery): Promise<SSOIdentity> {
    this.logger.log(
      `Getting SSO identity: provider=${query.provider}, externalId=${query.externalId}`,
    );

    const identity = await this.repo.findByProviderAndExternalId(
      query.provider,
      query.externalId,
    );

    if (!identity) {
      throw new NotFoundException(
        `SSO identity not found for provider ${query.provider} with externalId ${query.externalId}`,
      );
    }

    return identity;
  }
}
