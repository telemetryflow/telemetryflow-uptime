import { Controller, Post, Get, Put, Delete, Body, Param, Query, HttpCode, HttpStatus, UseGuards, Request, ForbiddenException } from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { ApiTags, ApiOperation, ApiResponse, ApiParam, ApiQuery, ApiBody, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../../auth/guards/permissions.guard';
import { RequirePermissions } from '../../../auth/decorators/permissions.decorator';
import { CreateUserCommand } from '../../application/commands/CreateUser.command';
import { UpdateUserCommand } from '../../application/commands/UpdateUser.command';
import { DeleteUserCommand } from '../../application/commands/DeleteUser.command';
import { ActivateUserCommand } from '../../application/commands/ActivateUser.command';
import { DeactivateUserCommand } from '../../application/commands/DeactivateUser.command';
import { ChangePasswordCommand } from '../../application/commands/ChangePassword.command';
import { GetUserQuery } from '../../application/queries/GetUser.query';
import { ListUsersQuery } from '../../application/queries/ListUsers.query';
import { AssignRoleToUserCommand } from '../../application/commands/AssignRoleToUser.command';
import { RevokeRoleFromUserCommand } from '../../application/commands/RevokeRoleFromUser.command';
import { GetUserRolesQuery } from '../../application/queries/GetUserRoles.query';
import { AssignPermissionToUserCommand } from '../../application/commands/AssignPermissionToUser.command';
import { RevokePermissionFromUserCommand } from '../../application/commands/RevokePermissionFromUser.command';
import { GetUserPermissionsQuery } from '../../application/queries/GetUserPermissions.query';
import { GetPermissionQuery } from '../../application/queries/GetPermission.query';
import { SendVerificationEmailCommand } from '../../../auth/application/commands/SendVerificationEmail.command';
import { AssignRoleDto } from '../dto/UserRole.dto';
import { AssignPermissionToUserDto } from '../dto/UserPermission.dto';
import { CreateUserDto, UpdateUserDto, AdminResetPasswordDto } from '../dto/User.dto';
import { UserResponseDto } from '../../application/dto/UserResponse.dto';
import { ActorContext } from '../../application/dto/ActorContext';
import { RoleHierarchy } from '../../domain/services/RoleHierarchy';

@ApiTags('iam-users')
@ApiBearerAuth('JWT')
@Controller('users')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class UserController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  /**
   * IDOR guard for write-path `:id` methods: verify the target user belongs to
   * the caller's organization (or the caller is a platform admin) before
   * dispatching any mutating command. Reuses the org-scoped GetUserQuery — if
   * the target is in another org it throws 404, blocking the write.
   */
  private async assertTargetInOrg(id: string, req: any): Promise<void> {
    const isPlatformAdmin = RoleHierarchy.isPlatformLevel(
      RoleHierarchy.maxLevel(req.user?.roles ?? []),
    );
    await this.queryBus.execute(
      new GetUserQuery(id, req.user?.organizationId, isPlatformAdmin || req.user?.userId === id),
    );
  }

  /**
   * Write guard for another user's account: the target must be in the caller's
   * organization AND ranked below the caller (platform roles may also manage
   * their peers). Custom roles and direct grants carry no rank, so a non-platform
   * caller must additionally hold every permission the target gets through them.
   */
  private async assertCanManageTarget(id: string, req: any): Promise<void> {
    await this.assertTargetInOrg(id, req);

    const actor = ActorContext.fromRequest(req.user);
    if (actor.userId === id) return;

    const roles: Array<{ name: string; permissions: string[] }> =
      await this.queryBus.execute(new GetUserRolesQuery(id));
    const targetLevel = RoleHierarchy.maxLevel(roles.map((role) => role.name));
    const isPlatform = RoleHierarchy.isPlatformLevel(actor.maxRoleLevel);
    const outranks = isPlatform
      ? actor.maxRoleLevel >= targetLevel
      : actor.maxRoleLevel > targetLevel;
    if (!outranks) {
      throw new ForbiddenException('You cannot manage a user at or above your own role');
    }
    if (isPlatform) return;

    const direct: Array<{ name: string }> = await this.queryBus.execute(new GetUserPermissionsQuery(id));
    const unranked = await Promise.all(
      roles
        .filter((role) => RoleHierarchy.levelOf(role.name) === 0)
        .flatMap((role) => role.permissions)
        .map((permissionId) => this.queryBus.execute(new GetPermissionQuery(permissionId))),
    );
    if (![...direct, ...unranked].every((permission) => actor.holdsPermission(permission.name))) {
      throw new ForbiddenException('You cannot manage a user holding permissions you do not have');
    }
  }

  @Post()
  @RequirePermissions('users:write')
  @ApiOperation({
    summary: 'Create user (admin)',
    description:
      'Admin creates a new user with optional organization, workspace, tenant and role assignment. Set sendEmailVerification=true to dispatch a verification email.',
  })
  @ApiResponse({ status: 201, description: 'User created successfully', type: UserResponseDto })
  @ApiBody({ type: CreateUserDto })
  async create(@Request() req: any, @Body() dto: CreateUserDto) {
    const result = await this.commandBus.execute(
      new CreateUserCommand(
        dto.email,
        dto.password,
        dto.firstName,
        dto.lastName,
        dto.organizationId,
        dto.workspaceId,
        dto.tenantId,
        dto.roleId,
        dto.sendEmailVerification ?? false,
        dto.forcePasswordChange ?? false,
        ActorContext.fromRequest(req.user),
      ),
    );
    if (result.emailVerificationRequired) {
      await this.commandBus.execute(
        new SendVerificationEmailCommand(result.userId, dto.email),
      );
    }
    return { id: result.userId };
  }

  @Get()
  @RequirePermissions('users:read')
  @ApiOperation({ summary: 'List users with filters and pagination' })
  @ApiResponse({ status: 200, type: [UserResponseDto] })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 20 })
  @ApiQuery({ name: 'search', required: false, description: 'Search by name or email' })
  @ApiQuery({ name: 'email', required: false })
  @ApiQuery({ name: 'organizationId', required: false })
  @ApiQuery({ name: 'workspaceId', required: false })
  @ApiQuery({ name: 'tenantId', required: false })
  @ApiQuery({ name: 'isActive', required: false, type: Boolean })
  async list(
    @Request() req: { user: any },
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('search') search?: string,
    @Query('email') email?: string,
    @Query('organizationId') organizationId?: string,
    @Query('workspaceId') workspaceId?: string,
    @Query('tenantId') tenantId?: string,
    @Query('isActive') isActive?: string,
  ) {
    const actor = ActorContext.fromRequest(req.user);

    const query = new ListUsersQuery(
      page ? Number(page) : 1,
      limit ? Number(limit) : 20,
      email,
      organizationId,
      workspaceId,
      tenantId,
      search,
      isActive !== undefined ? isActive === 'true' : undefined,
      actor,
    );
    return await this.queryBus.execute(query);
  }

  @Get(':id')
  @RequirePermissions('users:read')
  @ApiOperation({ summary: 'Get user by ID' })
  @ApiResponse({ status: 200, type: UserResponseDto })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 404, description: 'User not found' })
  @ApiParam({ name: 'id', description: 'User ID' })
  async get(@Request() req: any, @Param('id') id: string) {
    const isPlatformAdmin = RoleHierarchy.isPlatformLevel(
      RoleHierarchy.maxLevel(req.user?.roles ?? []),
    );
    const query = new GetUserQuery(
      id,
      req.user?.organizationId,
      isPlatformAdmin || req.user?.userId === id,
    );
    return await this.queryBus.execute(query);
  }

  @Put(':id')
  @RequirePermissions('users:write')
  @ApiOperation({ summary: 'Update user' })
  @ApiResponse({ status: 200, description: 'User updated successfully' })
  @ApiParam({ name: 'id', description: 'User ID' })
  @ApiBody({ type: UpdateUserDto })
  async update(@Request() req: any, @Param('id') id: string, @Body() dto: UpdateUserDto) {
    await this.assertCanManageTarget(id, req);
    const command = new UpdateUserCommand(id, dto.firstName, dto.lastName, dto.avatar, dto.timezone, dto.locale);
    await this.commandBus.execute(command);
    return { success: true };
  }

  @Delete(':id')
  @RequirePermissions('users:delete')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete user' })
  @ApiParam({ name: 'id', description: 'User ID' })
  @ApiResponse({ status: 204, description: 'User deleted' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 404, description: 'User not found' })
  async delete(@Request() req: any, @Param('id') id: string) {
    await this.assertCanManageTarget(id, req);
    const command = new DeleteUserCommand(id);
    await this.commandBus.execute(command);
  }

  @Post(':id/activate')
  @RequirePermissions('users:write')
  @ApiOperation({ summary: 'Activate user' })
  @ApiParam({ name: 'id', description: 'User ID' })
  @ApiResponse({ status: 200, description: 'User activated' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 404, description: 'User not found' })
  async activate(@Request() req: any, @Param('id') id: string) {
    await this.assertCanManageTarget(id, req);
    const command = new ActivateUserCommand(id);
    await this.commandBus.execute(command);
    return { success: true };
  }

  @Post(':id/deactivate')
  @RequirePermissions('users:write')
  @ApiOperation({ summary: 'Deactivate user' })
  @ApiParam({ name: 'id', description: 'User ID' })
  @ApiResponse({ status: 200, description: 'User deactivated' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 404, description: 'User not found' })
  async deactivate(@Request() req: any, @Param('id') id: string) {
    await this.assertCanManageTarget(id, req);
    const command = new DeactivateUserCommand(id);
    await this.commandBus.execute(command);
    return { success: true };
  }

  @Put(':id/password')
  @RequirePermissions('users:write')
  @ApiOperation({ summary: 'Admin reset user password' })
  @ApiResponse({ status: 200, description: 'Password reset successfully' })
  @ApiParam({ name: 'id', description: 'User ID' })
  @ApiBody({ type: AdminResetPasswordDto })
  async changePassword(@Request() req: any, @Param('id') id: string, @Body() dto: AdminResetPasswordDto) {
    await this.assertCanManageTarget(id, req);
    const command = new ChangePasswordCommand(id, dto.password);
    await this.commandBus.execute(command);
    return { success: true };
  }

  @Post(':id/roles')
  @RequirePermissions('users:write')
  @ApiOperation({ summary: 'Assign role to user' })
  @ApiParam({ name: 'id', description: 'User ID' })
  @ApiResponse({ status: 200, description: 'Role assigned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async assignRole(@Request() req: any, @Param('id') id: string, @Body() dto: AssignRoleDto) {
    await this.assertCanManageTarget(id, req);
    const command = new AssignRoleToUserCommand(id, dto.roleId, ActorContext.fromRequest(req.user));
    await this.commandBus.execute(command);
    return { success: true };
  }

  @Delete(':id/roles/:roleId')
  @RequirePermissions('users:write')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Revoke role from user' })
  @ApiParam({ name: 'id', description: 'User ID' })
  @ApiParam({ name: 'roleId', description: 'Role ID' })
  @ApiResponse({ status: 204, description: 'Role revoked' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async revokeRole(@Request() req: any, @Param('id') id: string, @Param('roleId') roleId: string) {
    await this.assertCanManageTarget(id, req);
    const command = new RevokeRoleFromUserCommand(id, roleId, ActorContext.fromRequest(req.user));
    await this.commandBus.execute(command);
  }

  @Get(':id/roles')
  @RequirePermissions('users:read')
  @ApiOperation({ summary: 'Get user roles' })
  @ApiParam({ name: 'id', description: 'User ID' })
  @ApiResponse({ status: 200, description: 'User roles' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async getUserRoles(@Request() req: any, @Param('id') id: string) {
    await this.assertTargetInOrg(id, req);
    const query = new GetUserRolesQuery(id);
    return await this.queryBus.execute(query);
  }

  // Direct permission grants are gated by `permissions:assign` (seeded only to
  // platform-level roles — NOT users:write, which Developer/Administrator hold).
  // The handler additionally refuses granting a permission the actor does not
  // itself hold, so a users:write holder can no longer self-escalate to
  // platform-reserved permissions (e.g. subscription:manage, region:write).
  @Post(':id/permissions')
  @RequirePermissions('permissions:assign')
  @ApiOperation({ summary: 'Assign permission to user' })
  @ApiParam({ name: 'id', description: 'User ID' })
  @ApiResponse({ status: 200, description: 'Permission assigned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async assignPermission(
    @Request() req: any,
    @Param('id') id: string,
    @Body() dto: AssignPermissionToUserDto,
  ) {
    await this.assertTargetInOrg(id, req);
    const command = new AssignPermissionToUserCommand(
      id,
      dto.permissionId,
      ActorContext.fromRequest(req.user),
    );
    await this.commandBus.execute(command);
    return { success: true };
  }

  @Delete(':id/permissions/:permissionId')
  @RequirePermissions('permissions:assign')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Revoke permission from user' })
  @ApiParam({ name: 'id', description: 'User ID' })
  @ApiParam({ name: 'permissionId', description: 'Permission ID' })
  @ApiResponse({ status: 204, description: 'Permission revoked' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async revokePermission(
    @Request() req: any,
    @Param('id') id: string,
    @Param('permissionId') permissionId: string,
  ) {
    await this.assertTargetInOrg(id, req);
    const command = new RevokePermissionFromUserCommand(
      id,
      permissionId,
      ActorContext.fromRequest(req.user),
    );
    await this.commandBus.execute(command);
  }

  @Get(':id/permissions')
  @RequirePermissions('users:read')
  @ApiOperation({ summary: 'Get user permissions' })
  @ApiParam({ name: 'id', description: 'User ID' })
  @ApiResponse({ status: 200, description: 'User permissions' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async getUserPermissions(@Request() req: any, @Param('id') id: string) {
    await this.assertTargetInOrg(id, req);
    const query = new GetUserPermissionsQuery(id);
    return await this.queryBus.execute(query);
  }
}
