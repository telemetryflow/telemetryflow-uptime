import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { CommandBus, QueryBus } from '@nestjs/cqrs';

import { JwtAuthGuard } from '@/modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/modules/auth/guards/permissions.guard';
import { RequirePermissions } from '@/modules/auth/decorators/permissions.decorator';
import { CurrentUser } from '@/modules/auth/presentation/decorators/current-user.decorator';
import type { AuthenticatedUser } from '@/modules/auth/interfaces/jwt-payload.interface';

import {
  CreateRumAppCommand,
  UpdateRumAppCommand,
  DeleteRumAppCommand,
  RotateRumAppKeyCommand,
} from '../../application/commands';
import { GetRumAppQuery, ListRumAppsQuery } from '../../application/queries';
import {
  CreateRumAppRequest,
  UpdateRumAppRequest,
  RumAppResponseDto,
  PaginatedRumAppsResponse,
} from '../../application/dto';
import { ListRumAppsQueryDto } from '../dto/RumApps.query';

const DEFAULT_PAGE = 1;
const DEFAULT_PAGE_SIZE = 20;

/**
 * RumAppsController — authenticated RUM app management API (Wave 4).
 *
 * Route base: `/api/v2/rum/apps` (`v2` comes from the global prefix in main.ts).
 * JWT + permissions guarded. Reads require `rum:read`; every mutation (create,
 * update, delete, key rotation) requires `rum:manage`. The `organizationId` is
 * ALWAYS taken from the JWT — never from the request body or params — so a token
 * can only ever manage its own org's RUM apps.
 */
@ApiTags('rum')
@ApiBearerAuth()
@Controller('rum/apps')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class RumAppsController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  private orgId(user: AuthenticatedUser): string {
    // A token with no org scope must be rejected, never silently defaulted —
    // a fallback would leak another tenant's RUM apps on multi-tenant deploys.
    if (!user?.organizationId) {
      throw new ForbiddenException('Authenticated user has no organization scope');
    }
    return user.organizationId;
  }

  @Get()
  @RequirePermissions('rum:read')
  @ApiOperation({
    summary: 'List RUM apps',
    description:
      'Paginated, org-scoped list of RUM apps (public key, origin allowlist, sampling, active state).',
  })
  @ApiOkResponse({ type: RumAppResponseDto, isArray: true })
  async list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListRumAppsQueryDto,
  ): Promise<{ success: true; data: PaginatedRumAppsResponse }> {
    const data = await this.queryBus.execute<ListRumAppsQuery, PaginatedRumAppsResponse>(
      new ListRumAppsQuery(
        this.orgId(user),
        query.page ?? DEFAULT_PAGE,
        query.pageSize ?? DEFAULT_PAGE_SIZE,
        query.isActive,
        query.search,
      ),
    );
    return { success: true, data };
  }

  @Get(':id')
  @RequirePermissions('rum:read')
  @ApiOperation({ summary: 'Get a RUM app by id' })
  @ApiParam({ name: 'id', description: 'RUM app id' })
  @ApiOkResponse({ type: RumAppResponseDto })
  async get(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<{ success: true; data: RumAppResponseDto }> {
    const data = await this.queryBus.execute<GetRumAppQuery, RumAppResponseDto>(
      new GetRumAppQuery(id, this.orgId(user)),
    );
    return { success: true, data };
  }

  @Post()
  @RequirePermissions('rum:manage')
  @ApiOperation({
    summary: 'Create a RUM app',
    description:
      'Creates a RUM app for the caller organization. A public key is generated server-side; there is no secret key.',
  })
  @ApiOkResponse({ type: RumAppResponseDto })
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: CreateRumAppRequest,
  ): Promise<{ success: true; data: RumAppResponseDto }> {
    const data = await this.commandBus.execute<CreateRumAppCommand, RumAppResponseDto>(
      new CreateRumAppCommand(
        this.orgId(user),
        body.name,
        body.origins ?? [],
        body.samplingHeadRate,
        user.userId,
      ),
    );
    return { success: true, data };
  }

  @Put(':id')
  @RequirePermissions('rum:manage')
  @ApiOperation({ summary: 'Update a RUM app' })
  @ApiParam({ name: 'id', description: 'RUM app id' })
  @ApiOkResponse({ type: RumAppResponseDto })
  async update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: UpdateRumAppRequest,
  ): Promise<{ success: true; data: RumAppResponseDto }> {
    const data = await this.commandBus.execute<UpdateRumAppCommand, RumAppResponseDto>(
      new UpdateRumAppCommand(
        id,
        this.orgId(user),
        body.name,
        body.origins,
        body.samplingHeadRate,
      ),
    );
    return { success: true, data };
  }

  @Delete(':id')
  @HttpCode(200)
  @RequirePermissions('rum:manage')
  @ApiOperation({
    summary: 'Delete (soft) a RUM app',
    description: 'Soft-deletes the app; existing telemetry is retained per TTL policy.',
  })
  @ApiParam({ name: 'id', description: 'RUM app id' })
  async remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<{ success: true }> {
    await this.commandBus.execute<DeleteRumAppCommand, void>(
      new DeleteRumAppCommand(id, this.orgId(user)),
    );
    return { success: true };
  }

  @Post(':id/rotate-key')
  @HttpCode(200)
  @RequirePermissions('rum:manage')
  @ApiOperation({
    summary: 'Rotate a RUM app public key',
    description:
      'Generates a fresh public key; the old key stops authenticating ingestion immediately. Update the browser snippet after rotating.',
  })
  @ApiParam({ name: 'id', description: 'RUM app id' })
  @ApiOkResponse({ type: RumAppResponseDto })
  async rotateKey(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<{ success: true; data: RumAppResponseDto }> {
    const data = await this.commandBus.execute<RotateRumAppKeyCommand, RumAppResponseDto>(
      new RotateRumAppKeyCommand(id, this.orgId(user), user.userId),
    );
    return { success: true, data };
  }
}
