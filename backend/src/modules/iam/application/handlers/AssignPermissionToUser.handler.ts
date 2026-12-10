import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject, ForbiddenException, NotFoundException } from '@nestjs/common';
import { AssignPermissionToUserCommand } from '../commands/AssignPermissionToUser.command';
import { IUserPermissionRepository } from '../../domain/repositories/IUserPermissionRepository';
import { IUserRepository } from '../../domain/repositories/IUserRepository';
import { IPermissionRepository } from '../../domain/repositories/IPermissionRepository';
import { UserId } from '../../domain/value-objects/UserId';
import { PermissionId } from '../../domain/value-objects/PermissionId';
import { EventBus } from '@nestjs/cqrs';
import { PermissionDirectlyAssignedEvent } from '../../domain/events/PermissionDirectlyAssigned.event';

@CommandHandler(AssignPermissionToUserCommand)
export class AssignPermissionToUserHandler implements ICommandHandler<AssignPermissionToUserCommand> {
  constructor(
    @Inject('IUserPermissionRepository')
    private readonly userPermissionRepository: IUserPermissionRepository,
    @Inject('IUserRepository')
    private readonly userRepository: IUserRepository,
    @Inject('IPermissionRepository')
    private readonly permissionRepository: IPermissionRepository,
    private readonly eventBus: EventBus,
  ) {}
  async execute(command: AssignPermissionToUserCommand): Promise<void> {
    const userId = UserId.fromString(command.userId);
    const permissionId = PermissionId.create(command.permissionId);

    // Anti-escalation: a direct permission grant must never let the actor hand
    // out authority it does not itself hold. The route already requires
    // `permissions:assign` (seeded only to platform-level roles), but a
    // non-platform actor that holds it may still only assign permissions it
    // effectively has, and only to users inside its own org/tenant. Without
    // this, users:write holders could self-grant platform-reserved permissions
    // (e.g. subscription:manage, region:write).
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
        throw new ForbiddenException('Cannot assign a permission you do not hold');
      }
    }

    await this.userPermissionRepository.assignPermission(userId, permissionId);
    this.eventBus.publish(new PermissionDirectlyAssignedEvent(userId.getValue(), permissionId.getValue()));
  }
}
