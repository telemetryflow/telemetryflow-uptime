import {
  Controller,
  Get,
  Post,
  Put,
  Body,
  Param,
  Query,
  Delete,
  HttpCode,
  HttpStatus,
  UseGuards,
  Request,
  BadRequestException,
  NotFoundException,
} from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
  ApiBody,
} from "@nestjs/swagger";
import { JwtAuthGuard } from "../../../auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "../../../auth/guards/permissions.guard";
import { RequirePermissions } from "../../../auth/decorators/permissions.decorator";
import { AuthenticatedUser } from "../../../auth/interfaces/jwt-payload.interface";
import { Inject } from "@nestjs/common";
import {
  ALERT_INSTANCE_REPOSITORY,
  IAlertInstanceRepository,
  PostmortemStatus,
} from "../../domain";
import { PostmortemService } from "../../application/services/Postmortem.service";
import { PostmortemResponseDto } from "../../application/dto";
import {
  CreatePostmortemRequestDto,
  UpdatePostmortemRequestDto,
  ToggleActionItemRequestDto,
  ListPostmortemsQueryDto,
} from "../dto";

@ApiTags("postmortems")
@ApiBearerAuth()
@Controller("postmortems")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class PostmortemsController {
  constructor(
    private readonly postmortemService: PostmortemService,
    @Inject(ALERT_INSTANCE_REPOSITORY)
    private readonly instanceRepository: IAlertInstanceRepository,
  ) {}

  @Get()
  @RequirePermissions("alert:read")
  @ApiOperation({
    summary: "List postmortems",
    description:
      "Get all postmortems for the organization with pagination and optional status filter",
  })
  @ApiResponse({ status: 200, description: "List of postmortems" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  async list(
    @Request() req: { user: AuthenticatedUser },
    @Query() queryDto: ListPostmortemsQueryDto,
  ) {
    if (!req.user.organizationId) {
      throw new BadRequestException("User must belong to an organization");
    }

    const data = await this.postmortemService.list(req.user.organizationId, {
      page: queryDto.page,
      pageSize: queryDto.pageSize,
      status: queryDto.status as PostmortemStatus | undefined,
    });

    return {
      status: "success",
      data: {
        items: data.items.map((pm) => PostmortemResponseDto.fromDomain(pm)),
        total: data.total,
        page: queryDto.page,
        pageSize: queryDto.pageSize,
      },
    };
  }

  @Get(":id")
  @RequirePermissions("alert:read")
  @ApiOperation({
    summary: "Get postmortem",
    description: "Get a postmortem document by ID",
  })
  @ApiParam({ name: "id", description: "Postmortem ID" })
  @ApiResponse({ status: 200, description: "Postmortem details" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Access denied" })
  @ApiResponse({ status: 404, description: "Postmortem not found" })
  async get(
    @Request() req: { user: AuthenticatedUser },
    @Param("id") id: string,
  ) {
    if (!req.user.organizationId) {
      throw new BadRequestException("User must belong to an organization");
    }

    const postmortem = await this.postmortemService.getById(
      id,
      req.user.organizationId,
    );
    return {
      status: "success",
      data: PostmortemResponseDto.fromDomain(postmortem),
    };
  }

  @Post()
  @RequirePermissions("alert:write")
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: "Create postmortem from incident",
    description:
      "Create a draft postmortem for an alert incident (one per incident)",
  })
  @ApiBody({ type: CreatePostmortemRequestDto })
  @ApiResponse({ status: 201, description: "Postmortem created" })
  @ApiResponse({ status: 400, description: "Invalid request" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Access denied" })
  @ApiResponse({ status: 404, description: "Alert instance not found" })
  @ApiResponse({ status: 409, description: "Postmortem already exists" })
  async create(
    @Request() req: { user: AuthenticatedUser },
    @Body() dto: CreatePostmortemRequestDto,
  ) {
    if (!req.user.organizationId) {
      throw new BadRequestException("User must belong to an organization");
    }

    const instance = await this.instanceRepository.findById(dto.incidentId);
    if (!instance || instance.getOrganizationId() !== req.user.organizationId) {
      throw new NotFoundException("Alert instance not found");
    }

    const postmortem = await this.postmortemService.createFromIncident(
      instance,
      req.user.userId,
    );
    return {
      status: "success",
      data: PostmortemResponseDto.fromDomain(postmortem),
    };
  }

  @Put(":id")
  @RequirePermissions("alert:write")
  @ApiOperation({
    summary: "Update postmortem",
    description: "Update an unpublished postmortem document",
  })
  @ApiParam({ name: "id", description: "Postmortem ID" })
  @ApiBody({ type: UpdatePostmortemRequestDto })
  @ApiResponse({ status: 200, description: "Postmortem updated" })
  @ApiResponse({ status: 400, description: "Cannot update published postmortem" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Access denied" })
  @ApiResponse({ status: 404, description: "Postmortem not found" })
  async update(
    @Request() req: { user: AuthenticatedUser },
    @Param("id") id: string,
    @Body() dto: UpdatePostmortemRequestDto,
  ) {
    if (!req.user.organizationId) {
      throw new BadRequestException("User must belong to an organization");
    }

    const postmortem = await this.postmortemService.update(
      id,
      req.user.organizationId,
      dto,
    );
    return {
      status: "success",
      data: PostmortemResponseDto.fromDomain(postmortem),
    };
  }

  @Post(":id/toggle-action-item")
  @RequirePermissions("alert:write")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Toggle action item completion",
    description: "Flip the done flag of a postmortem action item by index",
  })
  @ApiParam({ name: "id", description: "Postmortem ID" })
  @ApiBody({ type: ToggleActionItemRequestDto })
  @ApiResponse({ status: 200, description: "Action item toggled" })
  @ApiResponse({ status: 400, description: "Index out of range" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Access denied" })
  @ApiResponse({ status: 404, description: "Postmortem not found" })
  async toggleActionItem(
    @Request() req: { user: AuthenticatedUser },
    @Param("id") id: string,
    @Body() dto: ToggleActionItemRequestDto,
  ) {
    if (!req.user.organizationId) {
      throw new BadRequestException("User must belong to an organization");
    }

    const postmortem = await this.postmortemService.toggleActionItem(
      id,
      req.user.organizationId,
      dto.index,
    );
    return {
      status: "success",
      data: PostmortemResponseDto.fromDomain(postmortem),
    };
  }

  @Post(":id/submit")
  @RequirePermissions("alert:write")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Submit postmortem for review",
    description: "Move a draft postmortem into the in_review state",
  })
  @ApiParam({ name: "id", description: "Postmortem ID" })
  @ApiResponse({ status: 200, description: "Postmortem submitted for review" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Access denied" })
  @ApiResponse({ status: 404, description: "Postmortem not found" })
  async submitForReview(
    @Request() req: { user: AuthenticatedUser },
    @Param("id") id: string,
  ) {
    if (!req.user.organizationId) {
      throw new BadRequestException("User must belong to an organization");
    }

    const postmortem = await this.postmortemService.submitForReview(
      id,
      req.user.organizationId,
    );
    return {
      status: "success",
      data: PostmortemResponseDto.fromDomain(postmortem),
    };
  }

  @Post(":id/publish")
  @RequirePermissions("alert:write")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Publish postmortem",
    description:
      "Publish a reviewed postmortem. Published documents are locked from edits.",
  })
  @ApiParam({ name: "id", description: "Postmortem ID" })
  @ApiResponse({ status: 200, description: "Postmortem published" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Access denied" })
  @ApiResponse({ status: 404, description: "Postmortem not found" })
  async publish(
    @Request() req: { user: AuthenticatedUser },
    @Param("id") id: string,
  ) {
    if (!req.user.organizationId) {
      throw new BadRequestException("User must belong to an organization");
    }

    const postmortem = await this.postmortemService.publish(
      id,
      req.user.organizationId,
      req.user.userId,
    );
    return {
      status: "success",
      data: PostmortemResponseDto.fromDomain(postmortem),
    };
  }

  @Post(":id/unpublish")
  @RequirePermissions("alert:write")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Unpublish postmortem",
    description:
      "Revert a published postmortem to in_review so it can be edited, then republished.",
  })
  @ApiParam({ name: "id", description: "Postmortem ID" })
  @ApiResponse({ status: 200, description: "Postmortem unpublished" })
  @ApiResponse({ status: 404, description: "Postmortem not found" })
  async unpublish(
    @Request() req: { user: AuthenticatedUser },
    @Param("id") id: string,
  ) {
    if (!req.user.organizationId) {
      throw new BadRequestException("User must belong to an organization");
    }
    const postmortem = await this.postmortemService.unpublish(
      id,
      req.user.organizationId,
    );
    return {
      status: "success",
      data: PostmortemResponseDto.fromDomain(postmortem),
    };
  }

  @Post(":id/sync-rca")
  @RequirePermissions("alert:write")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Sync root cause from RCA",
    description:
      "Pull the latest completed RCA analysis content into the postmortem's rootCause field",
  })
  @ApiParam({ name: "id", description: "Postmortem ID" })
  @ApiResponse({ status: 200, description: "Root cause synced" })
  @ApiResponse({ status: 409, description: "No completed RCA available" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Access denied" })
  @ApiResponse({ status: 404, description: "Postmortem not found" })
  async syncRca(
    @Request() req: { user: AuthenticatedUser },
    @Param("id") id: string,
  ) {
    if (!req.user.organizationId) {
      throw new BadRequestException("User must belong to an organization");
    }

    const postmortem = await this.postmortemService.syncRootCause(
      id,
      req.user.organizationId,
    );
    return {
      status: "success",
      data: PostmortemResponseDto.fromDomain(postmortem),
    };
  }

  @Delete(":id")
  @RequirePermissions("alert:write")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Delete postmortem",
    description: "Soft-delete an unpublished postmortem",
  })
  @ApiParam({ name: "id", description: "Postmortem ID" })
  @ApiResponse({ status: 200, description: "Postmortem deleted" })
  @ApiResponse({ status: 403, description: "Cannot delete published postmortem" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 404, description: "Postmortem not found" })
  async remove(
    @Request() req: { user: AuthenticatedUser },
    @Param("id") id: string,
  ) {
    if (!req.user.organizationId) {
      throw new BadRequestException("User must belong to an organization");
    }

    await this.postmortemService.remove(id, req.user.organizationId);
    return { status: "success", data: null };
  }
}
