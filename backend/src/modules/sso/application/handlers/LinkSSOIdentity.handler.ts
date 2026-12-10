import { CommandHandler, ICommandHandler, EventBus } from '@nestjs/cqrs';
import { Inject, Logger, ConflictException } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import { LinkSSOIdentityCommand } from '../commands/LinkSSOIdentity.command';
import { SSOIdentity } from '../../domain/aggregates/SSOIdentity';
import { ISSOIdentityRepository } from '../../domain/repositories/ISSOIdentityRepository';

@CommandHandler(LinkSSOIdentityCommand)
export class LinkSSOIdentityHandler
  implements ICommandHandler<LinkSSOIdentityCommand>
{
  private readonly logger = new Logger(LinkSSOIdentityHandler.name);

  constructor(
    @Inject('ISSOIdentityRepository')
    private readonly repo: ISSOIdentityRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: LinkSSOIdentityCommand): Promise<SSOIdentity> {
    this.logger.log(
      `Linking SSO identity: provider=${command.provider}, externalId=${command.externalId}`,
    );

    const existing = await this.repo.findByProviderAndExternalId(
      command.provider,
      command.externalId,
    );

    if (existing) {
      throw new ConflictException(
        `SSO identity already linked for provider ${command.provider} with externalId ${command.externalId}`,
      );
    }

    const identity = SSOIdentity.create({
      id: uuidv4(),
      userId: command.userId,
      provider: command.provider,
      externalId: command.externalId,
      email: command.email,
      displayName: command.displayName,
    });

    await this.repo.save(identity);

    const events = identity.getUncommittedEvents();
    this.eventBus.publishAll(events);
    identity.commit();

    this.logger.log(`SSO identity linked successfully: id=${identity.id}`);

    return identity;
  }
}
