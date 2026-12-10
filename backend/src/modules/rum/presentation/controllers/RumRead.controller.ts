import {
  Controller,
  ForbiddenException,
  Get,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { QueryBus } from '@nestjs/cqrs';

import { JwtAuthGuard } from '@/modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/modules/auth/guards/permissions.guard';
import { RequirePermissions } from '@/modules/auth/decorators/permissions.decorator';
import { CurrentUser } from '@/modules/auth/presentation/decorators/current-user.decorator';
import type { AuthenticatedUser } from '@/modules/auth/interfaces/jwt-payload.interface';

import {
  GetRumOverviewQuery,
  GetRumTimeseriesQuery,
  ListRumSessionsQuery,
  GetRumSessionQuery,
  ListRumViewsQuery,
  ListRumErrorsQuery,
  GetRumErrorGroupQuery,
  ListRumResourcesQuery,
} from '../../application/queries';
import {
  RumWindowQueryDto,
  RumTimeseriesQueryDto,
  RumSessionsQueryDto,
  RumViewsQueryDto,
  RumErrorsQueryDto,
  RumResourcesQueryDto,
  RumErrorGroupQueryDto,
} from '../dto/RumRead.query';

const DEFAULT_PAGE = 1;
const DEFAULT_PAGE_SIZE = 20;

/**
 * RumReadController — authenticated RUM analytics read API (Wave 4).
 *
 * Route base: `/api/v2/rum` (`v2` from the global prefix in main.ts). Read-only,
 * JWT + permissions guarded (`rum:read`). Every read is org-scoped from the JWT;
 * `organizationId` is NEVER accepted from the request. All ClickHouse date
 * boundaries are handled by the read repository via `parseDateTime64BestEffort`.
 * The frontend (Waves 6/7) consumes these endpoints.
 */
@ApiTags('rum')
@ApiBearerAuth()
@Controller('rum')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class RumReadController {
  constructor(private readonly queryBus: QueryBus) {}

  private orgId(user: AuthenticatedUser): string {
    if (!user?.organizationId) {
      throw new ForbiddenException('Authenticated user has no organization scope');
    }
    return user.organizationId;
  }

  @Get('overview')
  @RequirePermissions('rum:read')
  @ApiOperation({
    summary: 'RUM overview metrics',
    description:
      'Org-scoped Core Web Vitals + traffic overview (sessions, views, error rate, p75 LCP/INP/CLS) for the stat row.',
  })
  async overview(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: RumWindowQueryDto,
  ) {
    const data = await this.queryBus.execute(
      new GetRumOverviewQuery(this.orgId(user), query.from, query.to, query.appId),
    );
    return { success: true, data };
  }

  @Get('timeseries')
  @RequirePermissions('rum:read')
  @ApiOperation({
    summary: 'RUM trend timeseries',
    description:
      'Org-scoped bucketed trends (sessions, page views, p50/p75/p95 Web Vitals, JS error count/rate) over time for the Overview + Performance charts. Bucket width via intervalSec (default 3600).',
  })
  async timeseries(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: RumTimeseriesQueryDto,
  ) {
    const data = await this.queryBus.execute(
      new GetRumTimeseriesQuery(
        this.orgId(user),
        query.from,
        query.to,
        query.intervalSec,
        query.appId,
      ),
    );
    return { success: true, data };
  }

  @Get('sessions')
  @RequirePermissions('rum:read')
  @ApiOperation({
    summary: 'List RUM sessions',
    description:
      'Paginated, org-scoped sessions filterable by app, country, device, browser, error presence and min duration.',
  })
  async sessions(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: RumSessionsQueryDto,
  ) {
    const data = await this.queryBus.execute(
      new ListRumSessionsQuery(
        this.orgId(user),
        query.page ?? DEFAULT_PAGE,
        query.pageSize ?? DEFAULT_PAGE_SIZE,
        query.from,
        query.to,
        query.appId,
        query.country,
        query.deviceType,
        query.browser,
        query.hasError,
        query.minDurationMs,
      ),
    );
    return { success: true, data };
  }

  @Get('sessions/:sessionId')
  @RequirePermissions('rum:read')
  @ApiOperation({ summary: 'Get a single RUM session (session replay context)' })
  @ApiParam({ name: 'sessionId', description: 'RUM session id' })
  async session(
    @CurrentUser() user: AuthenticatedUser,
    @Param('sessionId') sessionId: string,
  ) {
    const data = await this.queryBus.execute(
      new GetRumSessionQuery(this.orgId(user), sessionId),
    );
    return { success: true, data };
  }

  @Get('views')
  @RequirePermissions('rum:read')
  @ApiOperation({
    summary: 'List RUM page views',
    description:
      'Paginated, org-scoped page/route views filterable by app, session and URL path.',
  })
  async views(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: RumViewsQueryDto,
  ) {
    const data = await this.queryBus.execute(
      new ListRumViewsQuery(
        this.orgId(user),
        query.page ?? DEFAULT_PAGE,
        query.pageSize ?? DEFAULT_PAGE_SIZE,
        query.from,
        query.to,
        query.appId,
        query.sessionId,
        query.urlPath,
      ),
    );
    return { success: true, data };
  }

  @Get('errors')
  @RequirePermissions('rum:read')
  @ApiOperation({
    summary: 'List RUM error groups',
    description:
      'Paginated, org-scoped JS error groups filterable by app, release and type.',
  })
  async errors(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: RumErrorsQueryDto,
  ) {
    const data = await this.queryBus.execute(
      new ListRumErrorsQuery(
        this.orgId(user),
        query.page ?? DEFAULT_PAGE,
        query.pageSize ?? DEFAULT_PAGE_SIZE,
        query.from,
        query.to,
        query.appId,
        query.release,
        query.type,
      ),
    );
    return { success: true, data };
  }

  @Get('errors/:fingerprint')
  @RequirePermissions('rum:read')
  @ApiOperation({ summary: 'Get a RUM error group by fingerprint' })
  @ApiParam({ name: 'fingerprint', description: 'Error group fingerprint' })
  async errorGroup(
    @CurrentUser() user: AuthenticatedUser,
    @Param('fingerprint') fingerprint: string,
    @Query() query: RumErrorGroupQueryDto,
  ) {
    const data = await this.queryBus.execute(
      new GetRumErrorGroupQuery(
        this.orgId(user),
        fingerprint,
        query.from,
        query.to,
        query.appId,
      ),
    );
    return { success: true, data };
  }

  @Get('resources')
  @RequirePermissions('rum:read')
  @ApiOperation({
    summary: 'List RUM resource timings',
    description:
      'Paginated, org-scoped resource-timing rows filterable by app, session, view and HTTP status code.',
  })
  async resources(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: RumResourcesQueryDto,
  ) {
    const data = await this.queryBus.execute(
      new ListRumResourcesQuery(
        this.orgId(user),
        query.page ?? DEFAULT_PAGE,
        query.pageSize ?? DEFAULT_PAGE_SIZE,
        query.from,
        query.to,
        query.appId,
        query.sessionId,
        query.viewId,
        query.statusCode,
      ),
    );
    return { success: true, data };
  }
}
