import {
  Controller,
  Post,
  Get,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  Request,
  HttpCode,
  HttpStatus,
  UseGuards,
  ForbiddenException,
} from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiQuery,
  ApiBody,
  ApiBearerAuth,
} from "@nestjs/swagger";
import { CommandBus, QueryBus } from "@nestjs/cqrs";
import { JwtAuthGuard } from "../../../auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "../../../auth/guards/permissions.guard";
import { RequirePermissions } from "../../../auth/decorators/permissions.decorator";
import { RoleHierarchy } from "../../domain/services/RoleHierarchy";
import { CreatePermissionCommand } from "../../application/commands/CreatePermission.command";
import { UpdatePermissionCommand } from "../../application/commands/UpdatePermission.command";
import { DeletePermissionCommand } from "../../application/commands/DeletePermission.command";
import { GetPermissionQuery } from "../../application/queries/GetPermission.query";
import { ListPermissionsQuery } from "../../application/queries/ListPermissions.query";
import { PermissionResponseDto } from "../../application/dto/PermissionResponse.dto";
import {
  CreatePermissionDto,
  UpdatePermissionDto,
  ListPermissionsDto,
} from "../dto/Permission.dto";

@ApiTags("iam-permissions")
@ApiBearerAuth('JWT')
@Controller("permissions")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class PermissionController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  /**
   * Defense-in-depth: mutating the GLOBAL, tenant-shared permission catalog is a
   * platform-only operation. `permissions:write` is seeded only to Super
   * Administrator, but this guard ensures a future seed mistake cannot re-expose
   * catalog mutation to an org-scoped role. Read routes stay permission-gated.
   */
  private assertPlatform(req: any): void {
    const isPlatform = RoleHierarchy.isPlatformLevel(
      RoleHierarchy.maxLevel(req.user?.roles ?? []),
    );
    if (!isPlatform) {
      throw new ForbiddenException(
        "Only platform administrators can mutate the permission catalog",
      );
    }
  }

  @Post()
  @RequirePermissions("permissions:write")
  @ApiOperation({ summary: "Create permission" })
  @ApiBody({ type: CreatePermissionDto })
  @ApiResponse({ status: 201, type: PermissionResponseDto })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Forbidden" })
  async create(
    @Body() dto: CreatePermissionDto,
    @Request() req: any,
  ): Promise<PermissionResponseDto> {
    this.assertPlatform(req);
    const command = new CreatePermissionCommand(
      dto.name,
      dto.description,
      dto.resource,
      dto.action,
    );
    return await this.commandBus.execute(command);
  }

  @Get()
  @RequirePermissions("permissions:read")
  @ApiOperation({ summary: "List permissions" })
  @ApiQuery({ name: "resource", required: false, description: "Filter by resource" })
  @ApiResponse({ status: 200, type: [PermissionResponseDto] })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Forbidden" })
  async list(
    @Query() query: ListPermissionsDto,
  ): Promise<{ data: PermissionResponseDto[]; total: number }> {
    const queryObj = new ListPermissionsQuery(query.resource);
    return await this.queryBus.execute(queryObj);
  }

  @Get(":id")
  @RequirePermissions("permissions:read")
  @ApiOperation({ summary: "Get permission by ID" })
  @ApiParam({ name: "id", description: "Permission UUID" })
  @ApiResponse({ status: 200, type: PermissionResponseDto })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Forbidden" })
  @ApiResponse({ status: 404, description: "Permission not found" })
  async getById(@Param("id") id: string): Promise<PermissionResponseDto> {
    const query = new GetPermissionQuery(id);
    return await this.queryBus.execute(query);
  }

  @Patch(":id")
  @RequirePermissions("permissions:write")
  @ApiOperation({ summary: "Update permission" })
  @ApiParam({ name: "id", description: "Permission UUID" })
  @ApiBody({ type: UpdatePermissionDto })
  @ApiResponse({ status: 200, type: PermissionResponseDto })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Forbidden" })
  @ApiResponse({ status: 404, description: "Permission not found" })
  async update(
    @Param("id") id: string,
    @Body() dto: UpdatePermissionDto,
    @Request() req: any,
  ): Promise<PermissionResponseDto> {
    this.assertPlatform(req);
    const command = new UpdatePermissionCommand(
      id,
      dto.name,
      dto.description,
      dto.resource,
      dto.action,
    );
    return await this.commandBus.execute(command);
  }

  @Delete(":id")
  @RequirePermissions("permissions:write")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Delete permission" })
  @ApiParam({ name: "id", description: "Permission UUID" })
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Forbidden" })
  @ApiResponse({ status: 404, description: "Permission not found" })
  async delete(
    @Param("id") id: string,
    @Request() req: any,
  ): Promise<void> {
    this.assertPlatform(req);
    const command = new DeletePermissionCommand(id);
    await this.commandBus.execute(command);
  }
}
