import { CommandHandler, ICommandHandler, EventBus } from '@nestjs/cqrs';
import { Inject, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { AssignRoleToUserCommand } from '../commands/AssignRoleToUser.command';
import { IUserRoleRepository } from '../../domain/repositories/IUserRoleRepository';
import { IUserRepository } from '../../domain/repositories/IUserRepository';
import { IRoleRepository } from '../../domain/repositories/IRoleRepository';
import { UserId } from '../../domain/value-objects/UserId';
import { RoleId } from '../../domain/value-objects/RoleId';
import { RoleAssignedEvent } from '../../domain/events/RoleAssigned.event';
import { RoleHierarchy } from '../../domain/services/RoleHierarchy';
import { IPermissionRepository } from '../../domain/repositories/IPermissionRepository';
import { assertCanGrantPermissions } from '../utils/assertCanGrantPermissions';
import { CacheService } from '../../../../shared/cache/cache.service';
import { LoggerService } from '../../../../logger/logger.service';

@CommandHandler(AssignRoleToUserCommand)
export class AssignRoleToUserHandler implements ICommandHandler<AssignRoleToUserCommand> {
  private readonly context = AssignRoleToUserHandler.name;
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
    @Inject('IPermissionRepository')
    private readonly permissionRepository: IPermissionRepository,
  ) {}
  async execute(command: AssignRoleToUserCommand): Promise<void> {
    const userId = UserId.create(command.userId);
    const roleId = RoleId.create(command.roleId);

    // Multi-tenant guard: non-platform actors may only manage users inside
    // their own organization (and own tenant when tenant-scoped), and may
    // never assign a role above their own privilege level.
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
          'Cannot assign a role above your own privilege level',
        );
      }
      await assertCanGrantPermissions(
        actor,
        targetRole.getPermissions(),
        this.permissionRepository,
      );
    }

    const hasRole = await this.userRoleRepository.hasRole(userId, roleId);
    if (hasRole) {
      throw new ConflictException('User already has this role');
    }
    await this.userRoleRepository.assignRole(userId, roleId);
    // Invalidate permission cache for this user
    await this.cacheService.delete(`rbac:permissions:${command.userId}`);
    this.logger.log(
      `✓ Invalidated permission cache for user ${command.userId} after role assignment`,
      this.context,
    );
    this.eventBus.publish(new RoleAssignedEvent(command.userId, command.roleId));
  }
}
