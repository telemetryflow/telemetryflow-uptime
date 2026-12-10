import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject, ForbiddenException, NotFoundException } from '@nestjs/common';
import { RevokePermissionFromUserCommand } from '../commands/RevokePermissionFromUser.command';
import { IUserPermissionRepository } from '../../domain/repositories/IUserPermissionRepository';
import { IUserRepository } from '../../domain/repositories/IUserRepository';
import { IPermissionRepository } from '../../domain/repositories/IPermissionRepository';
import { UserId } from '../../domain/value-objects/UserId';
import { PermissionId } from '../../domain/value-objects/PermissionId';
import { EventBus } from '@nestjs/cqrs';
import { PermissionDirectlyRevokedEvent } from '../../domain/events/PermissionDirectlyRevoked.event';

@CommandHandler(RevokePermissionFromUserCommand)
export class RevokePermissionFromUserHandler implements ICommandHandler<RevokePermissionFromUserCommand> {
  constructor(
    @Inject('IUserPermissionRepository')
    private readonly userPermissionRepository: IUserPermissionRepository,
    @Inject('IUserRepository')
    private readonly userRepository: IUserRepository,
    @Inject('IPermissionRepository')
    private readonly permissionRepository: IPermissionRepository,
    private readonly eventBus: EventBus,
  ) {}
  async execute(command: RevokePermissionFromUserCommand): Promise<void> {
    const userId = UserId.fromString(command.userId);
    const permissionId = PermissionId.create(command.permissionId);

    // Mirror the assign path: a non-platform actor may only revoke direct
    // permissions it effectively holds, and only from users inside its own
    // org/tenant. Prevents tampering with grants above the actor's authority.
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
      const permission = await this.permissionRepository.findById(permissionId);
      if (!permission) {
        throw new NotFoundException('Permission not found');
      }
      if (!actor.holdsPermission(permission.getName())) {
        throw new ForbiddenException('Cannot revoke a permission you do not hold');
      }
    }

    await this.userPermissionRepository.revokePermission(userId, permissionId);
    this.eventBus.publish(new PermissionDirectlyRevokedEvent(userId.getValue(), permissionId.getValue()));
  }
}
