import { CommandHandler, ICommandHandler, EventBus } from '@nestjs/cqrs';
import { Inject, NotFoundException, ForbiddenException } from '@nestjs/common';
import { RevokeRoleFromUserCommand } from '../commands/RevokeRoleFromUser.command';
import { IUserRoleRepository } from '../../domain/repositories/IUserRoleRepository';
import { IUserRepository } from '../../domain/repositories/IUserRepository';
import { IRoleRepository } from '../../domain/repositories/IRoleRepository';
import { UserId } from '../../domain/value-objects/UserId';
import { RoleId } from '../../domain/value-objects/RoleId';
import { RoleRevokedEvent } from '../../domain/events/RoleRevoked.event';
import { RoleHierarchy } from '../../domain/services/RoleHierarchy';
import { CacheService } from '../../../../shared/cache/cache.service';
import { LoggerService } from '../../../../logger/logger.service';

@CommandHandler(RevokeRoleFromUserCommand)
export class RevokeRoleFromUserHandler implements ICommandHandler<RevokeRoleFromUserCommand> {
  private readonly context = RevokeRoleFromUserHandler.name;
  constructor(
    @Inject('IUserRoleRepository')
    private readonly userRoleRepository: IUserRoleRepository,
    @Inject('IUserRepository')
    private readonly userRepository: IUserRepository,
    @Inject('IRoleRepository')
    private readonly roleRepository: IRoleRepository,
    private readonly eventBus: EventBus,
    private readonly cacheService: CacheService,
    private readonly logger: LoggerService,
  ) {}
  async execute(command: RevokeRoleFromUserCommand): Promise<void> {
    const userId = UserId.create(command.userId);
    const roleId = RoleId.create(command.roleId);

    // Multi-tenant guard: non-platform actors may only manage users inside
    // their own organization (and own tenant when tenant-scoped), and may
    // never revoke a role above their own privilege level.
    const actor = command.actor;
    if (actor && !actor.isPlatformAdmin) {
      const targetUser = await this.userRepository.findById(userId);
      if (!targetUser) {
        throw new NotFoundException('User not found');
      }
      if (targetUser.getOrganizationId() !== actor.organizationId) {
        throw new ForbiddenException('Cannot manage users outside your organization');
      }
      if (actor.tenantId && targetUser.getTenantId() !== actor.tenantId) {
        throw new ForbiddenException('Cannot manage users outside your tenant');
      }
      const targetRole = await this.roleRepository.findById(roleId);
      if (!targetRole) {
        throw new NotFoundException('Role not found');
      }
      if (!RoleHierarchy.canAssignRole(actor.maxRoleLevel, targetRole.getName())) {
        throw new ForbiddenException(
          'Cannot revoke a role above your own privilege level',
        );
      }
    }

    const hasRole = await this.userRoleRepository.hasRole(userId, roleId);
    if (!hasRole) {
      throw new NotFoundException('User does not have this role');
    }
    await this.userRoleRepository.revokeRole(userId, roleId);
    // Invalidate permission cache for this user
    await this.cacheService.delete(`rbac:permissions:${command.userId}`);
    this.logger.log(
      `✓ Invalidated permission cache for user ${command.userId} after role revocation`,
      this.context,
    );
    this.eventBus.publish(new RoleRevokedEvent(command.userId, command.roleId));
  }
}
