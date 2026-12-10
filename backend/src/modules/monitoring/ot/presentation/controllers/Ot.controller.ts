import { resolveOrganizationId } from '@/shared/utils/org-resolver';
import {
  Controller, Get, Post, Body, Param, Query, UseGuards, Request,
  HttpCode, ParseUUIDPipe,
} from '@nestjs/common';
import { QueryBus } from '@nestjs/cqrs';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { JwtAuthGuard } from '@/modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/modules/auth/guards/permissions.guard';
import { RequirePermissions } from '@/modules/auth/decorators/permissions.decorator';

import { GetOtOverviewQuery } from '../../application/queries/GetOtOverview.query';
import { ListOtDevicesQuery } from '../../application/queries/ListOtDevices.query';
import { ListOtAssetsQuery } from '../../application/queries/ListOtAssets.query';
import { ListOtTagsQuery } from '../../application/queries/ListOtTags.query';
import { GetOtTagValuesQuery } from '../../application/queries/GetOtTagValues.query';
import { ListOtAlarmsQuery } from '../../application/queries/ListOtAlarms.query';
import { GetOtPurdueZonesQuery } from '../../application/queries/GetOtPurdueZones.query';

import { TagValueIngestionService } from '../../infrastructure/services/TagValueIngestionService';
import { AlarmIngestionService } from '../../infrastructure/services/AlarmIngestionService';
import { AssetIngestionService } from '../../infrastructure/services/AssetIngestionService';

import {
  ListOtDevicesQueryDto, ListOtAssetsQueryDto, ListOtTagsQueryDto,
  GetOtTagValuesQueryDto, ListOtAlarmsQueryDto,
  IngestTagValuesDto, IngestAlarmsDto, IngestAssetsDto,
} from '../dto/request.dto';

@ApiTags('OT Monitoring')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('ot-monitoring')
export class OtController {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly tagValueIngestion: TagValueIngestionService,
    private readonly alarmIngestion: AlarmIngestionService,
    private readonly assetIngestion: AssetIngestionService,
  ) {}

  // ── Read APIs ───────────────────────────────────────────────────────────────
  @Get('overview')
  @ApiOperation({ summary: 'OT monitoring overview (devices + assets + tags + alarms + Purdue zoning)' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('ot:overview:read')
  getOverview(@Request() req: any) {
    const orgId = resolveOrganizationId(req);
    return this.queryBus.execute(new GetOtOverviewQuery(orgId));
  }

  @Get('devices')
  @ApiOperation({ summary: 'List OT devices' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('ot:devices:read')
  listDevices(@Request() req: any, @Query() query: ListOtDevicesQueryDto) {
    const orgId = resolveOrganizationId(req);
    return this.queryBus.execute(
      new ListOtDevicesQuery({
        organizationId: orgId,
        protocol: query.protocol,
        status: query.status,
        purdueLevel: query.purdueLevel,
        search: query.search,
        limit: query.limit ?? 20,
        offset: query.offset ?? 0,
      }),
    );
  }

  @Get('assets')
  @ApiOperation({ summary: 'List discovered OT assets' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('ot:assets:read')
  listAssets(@Request() req: any, @Query() query: ListOtAssetsQueryDto) {
    const orgId = resolveOrganizationId(req);
    return this.queryBus.execute(
      new ListOtAssetsQuery({
        organizationId: orgId,
        vendor: query.vendor,
        protocol: query.protocol,
        search: query.search,
        limit: query.limit ?? 20,
        offset: query.offset ?? 0,
      }),
    );
  }

  @Get('tags')
  @ApiOperation({ summary: 'List OT tags (registry projection)' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('ot:tags:read')
  listTags(@Request() req: any, @Query() query: ListOtTagsQueryDto) {
    const orgId = resolveOrganizationId(req);
    return this.queryBus.execute(
      new ListOtTagsQuery({
        organizationId: orgId,
        deviceId: query.deviceId,
        quality: query.quality,
        search: query.search,
        limit: query.limit ?? 20,
        offset: query.offset ?? 0,
      }),
    );
  }

  @Get('tags/:id/values')
  @ApiOperation({ summary: 'Tag time-series values (range-routed raw / 1m / 1h)' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('ot:tags:read')
  getTagValues(
    @Request() req: any,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: GetOtTagValuesQueryDto,
  ) {
    const orgId = resolveOrganizationId(req);
    return this.queryBus.execute(
      new GetOtTagValuesQuery({
        organizationId: orgId,
        tagId: id,
        from: query.from,
        to: query.to,
      }),
    );
  }

  @Get('alarms')
  @ApiOperation({ summary: 'List OT alarms (filterable, org-scoped)' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('ot:alarms:read')
  listAlarms(@Request() req: any, @Query() query: ListOtAlarmsQueryDto) {
    const orgId = resolveOrganizationId(req);
    return this.queryBus.execute(
      new ListOtAlarmsQuery({
        organizationId: orgId,
        from: query.from,
        to: query.to,
        severity: query.severity,
        deviceId: query.deviceId,
        state: query.state,
        limit: query.limit ?? 50,
        offset: query.offset ?? 0,
      }),
    );
  }

  @Get('purdue-zones')
  @ApiOperation({ summary: 'Purdue zoning model (zones + inter-zone links for the node graph)' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('ot:purdue:read')
  getPurdueZones(@Request() req: any) {
    const orgId = resolveOrganizationId(req);
    return this.queryBus.execute(new GetOtPurdueZonesQuery(orgId));
  }

  // ── Ingestion APIs (agent-facing) ─────────────────────────────────────────────
  @Post('tag-values')
  @HttpCode(204)
  @ApiOperation({ summary: 'Ingest a batch of OT tag samples (agent push)' })
  @ApiResponse({ status: 204 })
  @RequirePermissions('ot:ingest:write')
  async ingestTagValues(@Request() req: any, @Body() body: IngestTagValuesDto): Promise<void> {
    const orgId = resolveOrganizationId(req);
    const workspaceId = req.user?.workspaceId ?? '';
    await this.tagValueIngestion.ingest(orgId, workspaceId, body.samples);
  }

  @Post('alarms')
  @HttpCode(204)
  @ApiOperation({ summary: 'Ingest a batch of OT alarm events (agent push)' })
  @ApiResponse({ status: 204 })
  @RequirePermissions('ot:ingest:write')
  async ingestAlarms(@Request() req: any, @Body() body: IngestAlarmsDto): Promise<void> {
    const orgId = resolveOrganizationId(req);
    await this.alarmIngestion.ingest(orgId, body.events);
  }

  @Post('assets')
  @HttpCode(204)
  @ApiOperation({ summary: 'Ingest a batch of discovered OT assets (agent push)' })
  @ApiResponse({ status: 204 })
  @RequirePermissions('ot:ingest:write')
  async ingestAssets(@Request() req: any, @Body() body: IngestAssetsDto): Promise<void> {
    const orgId = resolveOrganizationId(req);
    await this.assetIngestion.ingest(orgId, body.discovered);
  }
}
