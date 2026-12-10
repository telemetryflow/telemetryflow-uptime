import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject, Logger, NotFoundException, ForbiddenException } from '@nestjs/common';
import { UnlinkSSOIdentityCommand } from '../commands/UnlinkSSOIdentity.command';
import { ISSOIdentityRepository } from '../../domain/repositories/ISSOIdentityRepository';

@CommandHandler(UnlinkSSOIdentityCommand)
export class UnlinkSSOIdentityHandler
  implements ICommandHandler<UnlinkSSOIdentityCommand>
{
  private readonly logger = new Logger(UnlinkSSOIdentityHandler.name);

  constructor(
    @Inject('ISSOIdentityRepository')
    private readonly repo: ISSOIdentityRepository,
  ) {}

  async execute(command: UnlinkSSOIdentityCommand): Promise<void> {
    this.logger.log(
      `Unlinking SSO identity: id=${command.identityId}, requestedBy=${command.userId}`,
    );

    const identities = await this.repo.findByUserId(command.userId);
    const target = identities.find((i) => i.id === command.identityId);

    if (!target) {
      throw new NotFoundException(
        `SSO identity ${command.identityId} not found for user ${command.userId}`,
      );
    }

    if (target.userId !== command.userId) {
      throw new ForbiddenException(
        `User ${command.userId} is not authorized to unlink identity ${command.identityId}`,
      );
    }

    await this.repo.delete(command.identityId);

    this.logger.log(
      `SSO identity unlinked successfully: id=${command.identityId}`,
    );
  }
}
