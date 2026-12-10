import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { Inject, Logger } from '@nestjs/common';
import { ListSSOIdentitiesQuery } from '../queries/ListSSOIdentities.query';
import { SSOIdentity } from '../../domain/aggregates/SSOIdentity';
import { ISSOIdentityRepository } from '../../domain/repositories/ISSOIdentityRepository';

@QueryHandler(ListSSOIdentitiesQuery)
export class ListSSOIdentitiesHandler
  implements IQueryHandler<ListSSOIdentitiesQuery>
{
  private readonly logger = new Logger(ListSSOIdentitiesHandler.name);

  constructor(
    @Inject('ISSOIdentityRepository')
    private readonly repo: ISSOIdentityRepository,
  ) {}

  async execute(query: ListSSOIdentitiesQuery): Promise<SSOIdentity[]> {
    this.logger.log(`Listing SSO identities for userId=${query.userId}`);

    const identities = await this.repo.findByUserId(query.userId);

    this.logger.log(
      `Found ${identities.length} SSO identities for userId=${query.userId}`,
    );

    return identities;
  }
}
