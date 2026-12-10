import {
  Controller,
  Post,
  Get,
  Patch,
  Delete,
  Body,
  Param,
  Request,
  HttpCode,
  HttpStatus,
  UseGuards,
} from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBody,
  ApiBearerAuth,
} from "@nestjs/swagger";
import { CommandBus, QueryBus } from "@nestjs/cqrs";
import { JwtAuthGuard } from "../../../auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "../../../auth/guards/permissions.guard";
import { RequirePermissions } from "../../../auth/decorators/permissions.decorator";
import { CreateGroupCommand } from "../../application/commands/CreateGroup.command";
import { UpdateGroupCommand } from "../../application/commands/UpdateGroup.command";
import { DeleteGroupCommand } from "../../application/commands/DeleteGroup.command";
import { AddUserToGroupCommand } from "../../application/commands/AddUserToGroup.command";
import { RemoveUserFromGroupCommand } from "../../application/commands/RemoveUserFromGroup.command";
import { GetGroupQuery } from "../../application/queries/GetGroup.query";
import { ListGroupsQuery } from "../../application/queries/ListGroups.query";
import { GroupResponseDto } from "../../application/dto/GroupResponse.dto";
import { CreateGroupDto, UpdateGroupDto, AddUserDto } from "../dto/Group.dto";
import { RoleHierarchy } from "../../domain/services/RoleHierarchy";

@ApiTags("iam-groups")
@ApiBearerAuth('JWT')
@Controller("iam/groups")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class GroupController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  /** Actor's org + platform-admin status, derived from the JWT (never the body). */
  private actorScope(req: any): { orgId?: string; isPlatformAdmin: boolean } {
    return {
      orgId: req.user?.organizationId,
      isPlatformAdmin: RoleHierarchy.isPlatformLevel(
        RoleHierarchy.maxLevel(req.user?.roles ?? []),
      ),
    };
  }

  @Post()
  @RequirePermissions("groups:write")
  @ApiOperation({ summary: "Create group" })
  @ApiBody({ type: CreateGroupDto })
  @ApiResponse({ status: 201, type: GroupResponseDto })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Forbidden" })
  async create(
    @Request() req: any,
    @Body() dto: CreateGroupDto,
  ): Promise<GroupResponseDto> {
    const { orgId, isPlatformAdmin } = this.actorScope(req);
    // Non-platform callers may only create groups in their OWN org — the body's
    // organizationId is ignored (mass-assignment guard). Platform admins may
    // target any org via the body (falls back to their own).
    const organizationId = isPlatformAdmin
      ? (dto.organizationId ?? orgId)
      : orgId;
    const command = new CreateGroupCommand(
      dto.name,
      dto.description,
      organizationId,
    );
    return await this.commandBus.execute(command);
  }

  @Get()
  @RequirePermissions("groups:read")
  @ApiOperation({ summary: "List groups" })
  @ApiResponse({ status: 200, type: [GroupResponseDto] })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Forbidden" })
  async list(@Request() req: any): Promise<GroupResponseDto[]> {
    const { orgId, isPlatformAdmin } = this.actorScope(req);
    const query = new ListGroupsQuery(orgId, isPlatformAdmin);
    return await this.queryBus.execute(query);
  }

  @Get(":id")
  @RequirePermissions("groups:read")
  @ApiOperation({ summary: "Get group by ID" })
  @ApiParam({ name: "id", description: "Group UUID" })
  @ApiResponse({ status: 200, type: GroupResponseDto })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Forbidden" })
  @ApiResponse({ status: 404, description: "Group not found" })
  async getById(
    @Request() req: any,
    @Param("id") id: string,
  ): Promise<GroupResponseDto> {
    const { orgId, isPlatformAdmin } = this.actorScope(req);
    const query = new GetGroupQuery(id, orgId, isPlatformAdmin);
    return await this.queryBus.execute(query);
  }

  @Patch(":id")
  @RequirePermissions("groups:write")
  @ApiOperation({ summary: "Update group" })
  @ApiParam({ name: "id", description: "Group UUID" })
  @ApiBody({ type: UpdateGroupDto })
  @ApiResponse({ status: 200, type: GroupResponseDto })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Forbidden" })
  @ApiResponse({ status: 404, description: "Group not found" })
  async update(
    @Request() req: any,
    @Param("id") id: string,
    @Body() dto: UpdateGroupDto,
  ): Promise<GroupResponseDto> {
    const { orgId, isPlatformAdmin } = this.actorScope(req);
    const command = new UpdateGroupCommand(
      id,
      dto.name,
      dto.description,
      orgId,
      isPlatformAdmin,
    );
    return await this.commandBus.execute(command);
  }

  @Delete(":id")
  @RequirePermissions("groups:delete")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Delete group" })
  @ApiParam({ name: "id", description: "Group UUID" })
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Forbidden" })
  @ApiResponse({ status: 404, description: "Group not found" })
  async delete(
    @Request() req: any,
    @Param("id") id: string,
  ): Promise<void> {
    const { orgId, isPlatformAdmin } = this.actorScope(req);
    const command = new DeleteGroupCommand(id, orgId, isPlatformAdmin);
    await this.commandBus.execute(command);
  }

  @Post(":id/users")
  @RequirePermissions("groups:write")
  @ApiOperation({ summary: "Add user to group" })
  @ApiParam({ name: "id", description: "Group UUID" })
  @ApiBody({ type: AddUserDto })
  @ApiResponse({ status: 200, type: GroupResponseDto })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Forbidden" })
  async addUser(
    @Request() req: any,
    @Param("id") id: string,
    @Body() dto: AddUserDto,
  ): Promise<GroupResponseDto> {
    const { orgId, isPlatformAdmin } = this.actorScope(req);
    const command = new AddUserToGroupCommand(
      id,
      dto.userId,
      orgId,
      isPlatformAdmin,
    );
    return await this.commandBus.execute(command);
  }

  @Get(":id/users")
  @RequirePermissions("groups:read")
  @ApiOperation({ summary: "Get users in group" })
  @ApiParam({ name: "id", description: "Group UUID" })
  @ApiResponse({ status: 200, type: GroupResponseDto })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Forbidden" })
  async getUsers(
    @Request() req: any,
    @Param("id") id: string,
  ): Promise<GroupResponseDto> {
    const { orgId, isPlatformAdmin } = this.actorScope(req);
    const query = new GetGroupQuery(id, orgId, isPlatformAdmin);
    return await this.queryBus.execute(query);
  }

  @Delete(":id/users/:userId")
  @RequirePermissions("groups:write")
  @ApiOperation({ summary: "Remove user from group" })
  @ApiParam({ name: "id", description: "Group UUID" })
  @ApiParam({ name: "userId", description: "User UUID" })
  @ApiResponse({ status: 200, type: GroupResponseDto })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Forbidden" })
  async removeUser(
    @Request() req: any,
    @Param("id") id: string,
    @Param("userId") userId: string,
  ): Promise<GroupResponseDto> {
    const { orgId, isPlatformAdmin } = this.actorScope(req);
    const command = new RemoveUserFromGroupCommand(
      id,
      userId,
      orgId,
      isPlatformAdmin,
    );
    return await this.commandBus.execute(command);
  }
}
