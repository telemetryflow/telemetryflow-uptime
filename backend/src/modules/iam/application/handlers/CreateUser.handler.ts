import { CommandHandler, ICommandHandler, EventBus } from '@nestjs/cqrs';
import { Inject, ConflictException, BadRequestException, ForbiddenException } from '@nestjs/common';
import * as argon2 from 'argon2';
import { CreateUserCommand } from '../commands/CreateUser.command';
import { IUserRepository } from '../../domain/repositories/IUserRepository';
import { IRoleRepository } from '../../domain/repositories/IRoleRepository';
import { IUserRoleRepository } from '../../domain/repositories/IUserRoleRepository';
import { IOrganizationRepository } from '../../domain/repositories/IOrganizationRepository';
import { IWorkspaceRepository } from '../../domain/repositories/IWorkspaceRepository';
import { ITenantRepository } from '../../domain/repositories/ITenantRepository';
import { User } from '../../domain/aggregates/User';
import { Email } from '../../domain/value-objects/Email';
import { UserId } from '../../domain/value-objects/UserId';
import { RoleId } from '../../domain/value-objects/RoleId';
import { OrganizationId } from '../../domain/value-objects/OrganizationId';
import { WorkspaceId } from '../../domain/value-objects/WorkspaceId';
import { TenantId } from '../../domain/value-objects/TenantId';
import { RoleHierarchy } from '../../domain/services/RoleHierarchy';
import { IPermissionRepository } from '../../domain/repositories/IPermissionRepository';
import { assertCanGrantPermissions } from '../utils/assertCanGrantPermissions';

export interface CreateUserResult {
  userId: string;
  emailVerificationRequired: boolean;
}

@CommandHandler(CreateUserCommand)
export class CreateUserHandler implements ICommandHandler<CreateUserCommand> {
  constructor(
    @Inject('IUserRepository')
    private readonly userRepository: IUserRepository,
    @Inject('IRoleRepository')
    private readonly roleRepository: IRoleRepository,
    @Inject('IUserRoleRepository')
    private readonly userRoleRepository: IUserRoleRepository,
    @Inject('IOrganizationRepository')
    private readonly organizationRepository: IOrganizationRepository,
    @Inject('IWorkspaceRepository')
    private readonly workspaceRepository: IWorkspaceRepository,
    @Inject('ITenantRepository')
    private readonly tenantRepository: ITenantRepository,
    private readonly eventBus: EventBus,
    @Inject('IPermissionRepository')
    private readonly permissionRepository: IPermissionRepository,
  ) {}

  async execute(command: CreateUserCommand): Promise<CreateUserResult> {
    // 0. Actor scope + anti-escalation (multi-tenant guard)
    const actor = command.actor;
    const actorLevel = actor ? actor.maxRoleLevel : 0;
    const isPlatform = actor ? actor.isPlatformAdmin : false;

    // Resolve the effective role up-front so its level can be checked.
    const role = command.roleId
      ? await this.roleRepository.findById(RoleId.create(command.roleId))
      : await this.roleRepository.findByName('Viewer');
    if (command.roleId && !role) {
      throw new BadRequestException('Role not found');
    }
    // Anti-escalation: an explicitly requested role may not exceed the actor's
    // own level (the implicit Viewer fallback is always safe).
    if (command.roleId && role && !RoleHierarchy.canAssignRole(actorLevel, role.getName())) {
      throw new ForbiddenException(
        'Cannot assign a role above your own privilege level',
      );
    }
    if (command.roleId && role && actor && !isPlatform) {
      await assertCanGrantPermissions(
        actor,
        role.getPermissions(),
        this.permissionRepository,
      );
    }

    // Non-platform actors are confined to their own organization: an omitted
    // organizationId defaults to the actor's, and an explicit one must match.
    let organizationId = command.organizationId;
    if (!isPlatform && actor) {
      if (!organizationId) organizationId = actor.organizationId ?? undefined;
      if (organizationId && organizationId !== actor.organizationId) {
        throw new ForbiddenException('Cannot create users outside your organization');
      }
    }

    // Tenant-bound actors are confined to their own tenant: an omitted
    // tenantId defaults to the actor's (so the created user can never be
    // broader-scoped than its creator), and an explicit one must match.
    let tenantId = command.tenantId;
    if (!isPlatform && actor && actor.tenantId) {
      if (!tenantId) tenantId = actor.tenantId;
      if (tenantId !== actor.tenantId) {
        throw new ForbiddenException('Cannot create users outside your tenant');
      }
    }

    // 1. Validate email uniqueness
    const email = Email.create(command.email);
    const existingUser = await this.userRepository.findByEmail(email);
    if (existingUser) {
      throw new ConflictException('Email already registered');
    }

    // 2. Validate organization (if provided)
    if (organizationId) {
      const org = await this.organizationRepository.findById(
        OrganizationId.create(organizationId),
      );
      if (!org) {
        throw new BadRequestException('Organization not found');
      }
    }

    // 3. Validate workspace belongs to organization (if provided)
    if (command.workspaceId) {
      const workspace = await this.workspaceRepository.findById(
        WorkspaceId.create(command.workspaceId),
      );
      if (!workspace) {
        throw new BadRequestException('Workspace not found');
      }
      if (
        organizationId &&
        workspace.organizationId.getValue() !== organizationId
      ) {
        throw new BadRequestException(
          'Workspace does not belong to the specified organization',
        );
      }
      // Non-platform actors may only place users in workspaces of their own org.
      if (!isPlatform && actor && workspace.organizationId.getValue() !== actor.organizationId) {
        throw new ForbiddenException(
          'Cannot create users in a workspace outside your organization',
        );
      }
    }

    // 4. Validate tenant belongs to workspace (if resolved)
    if (tenantId) {
      const tenant = await this.tenantRepository.findById(
        TenantId.create(tenantId),
      );
      if (!tenant) {
        throw new BadRequestException('Tenant not found');
      }
      if (
        command.workspaceId &&
        tenant.getWorkspaceId().getValue() !== command.workspaceId
      ) {
        throw new BadRequestException(
          'Tenant does not belong to the specified workspace',
        );
      }
      // Non-platform actors may only place users in tenants inside their own
      // org (via the tenant's workspace). Tenant equality for tenant-bound
      // actors is already guaranteed by the defaulting step above.
      if (!isPlatform && actor) {
        const tenantWorkspace = await this.workspaceRepository.findById(
          tenant.getWorkspaceId(),
        );
        if (
          !tenantWorkspace ||
          tenantWorkspace.organizationId.getValue() !== actor.organizationId
        ) {
          throw new ForbiddenException(
            'Cannot create users in a tenant outside your organization',
          );
        }
      }
    }

    // 5. Hash password
    const passwordHash = await argon2.hash(command.password);

    // 6. Create user aggregate (tenantId/organizationId resolved + scoped above)
    const user = User.create(
      email,
      passwordHash,
      command.firstName,
      command.lastName,
      tenantId || null,
      organizationId || null,
    );

    if (command.forcePasswordChange) {
      user.requirePasswordChange();
    }

    // 7. Persist
    await this.userRepository.save(user);
    const userId = user.getId().getValue();

    // 8. Assign role — pre-resolved in step 0 (Viewer fallback or provided roleId)

    if (role) {
      await this.userRoleRepository.assignRole(
        UserId.create(userId),
        RoleId.create(role.getId().getValue()),
      );
    }

    // 9. Publish domain events
    user.domainEvents.forEach((event) => this.eventBus.publish(event));

    return { userId, emailVerificationRequired: command.sendEmailVerification };
  }
}
