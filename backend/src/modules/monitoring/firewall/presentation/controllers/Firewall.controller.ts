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

import { GetFirewallOverviewQuery } from '../../application/queries/GetFirewallOverview.query';
import { ListFirewallDevicesQuery } from '../../application/queries/ListFirewallDevices.query';
import { ListFirewallThreatsQuery } from '../../application/queries/ListFirewallThreats.query';
import { ListDeviceRulesQuery } from '../../application/queries/ListDeviceRules.query';

import { ThreatIngestionService } from '../../infrastructure/services/ThreatIngestionService';
import { SessionIngestionService } from '../../infrastructure/services/SessionIngestionService';
import { RuleHitIngestionService } from '../../infrastructure/services/RuleHitIngestionService';

import {
  ListFirewallDevicesQueryDto, ListFirewallThreatsQueryDto,
  IngestThreatsDto, IngestSessionsDto, IngestRuleHitsDto,
} from '../dto/request.dto';

@ApiTags('Firewall Monitoring')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('firewall-monitoring')
export class FirewallController {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly threatIngestion: ThreatIngestionService,
    private readonly sessionIngestion: SessionIngestionService,
    private readonly ruleHitIngestion: RuleHitIngestionService,
  ) {}

  // ── Read APIs ───────────────────────────────────────────────────────────────
  @Get('overview')
  @ApiOperation({ summary: 'Firewall security overview (devices + threats + rule hygiene)' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('firewall:overview:read')
  getOverview(@Request() req: any) {
    const orgId = resolveOrganizationId(req);
    return this.queryBus.execute(new GetFirewallOverviewQuery(orgId));
  }

  @Get('devices')
  @ApiOperation({ summary: 'List firewall devices' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('firewall:devices:read')
  listDevices(@Request() req: any, @Query() query: ListFirewallDevicesQueryDto) {
    const orgId = resolveOrganizationId(req);
    return this.queryBus.execute(
      new ListFirewallDevicesQuery({
        organizationId: orgId,
        vendor: query.vendor,
        status: query.status,
        search: query.search,
        limit: query.limit ?? 20,
        offset: query.offset ?? 0,
      }),
    );
  }

  @Get('threats')
  @ApiOperation({ summary: 'List firewall threat events (filterable, org-scoped)' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('firewall:threats:read')
  listThreats(@Request() req: any, @Query() query: ListFirewallThreatsQueryDto) {
    const orgId = resolveOrganizationId(req);
    return this.queryBus.execute(
      new ListFirewallThreatsQuery({
        organizationId: orgId,
        from: query.from,
        to: query.to,
        severity: query.severity,
        threatType: query.threatType,
        srcIp: query.srcIp,
        dstIp: query.dstIp,
        deviceId: query.deviceId,
        mitreTechnique: query.mitreTechnique,
        limit: query.limit ?? 50,
        offset: query.offset ?? 0,
      }),
    );
  }

  @Get('devices/:id/rules')
  @ApiOperation({ summary: 'List a device\'s firewall rules with hygiene flags' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('firewall:rules:read')
  listDeviceRules(@Request() req: any, @Param('id', ParseUUIDPipe) id: string) {
    const orgId = resolveOrganizationId(req);
    return this.queryBus.execute(new ListDeviceRulesQuery(orgId, id));
  }

  // ── Ingestion APIs (agent-facing) ─────────────────────────────────────────────
  @Post('threats')
  @HttpCode(204)
  @ApiOperation({ summary: 'Ingest a batch of firewall threat events (agent push)' })
  @ApiResponse({ status: 204 })
  @RequirePermissions('firewall:ingest:write')
  async ingestThreats(@Request() req: any, @Body() body: IngestThreatsDto): Promise<void> {
    const orgId = resolveOrganizationId(req);
    await this.threatIngestion.ingest(orgId, body.events);
  }

  @Post('sessions')
  @HttpCode(204)
  @ApiOperation({ summary: 'Ingest a batch of firewall session-table samples (agent push)' })
  @ApiResponse({ status: 204 })
  @RequirePermissions('firewall:ingest:write')
  async ingestSessions(@Request() req: any, @Body() body: IngestSessionsDto): Promise<void> {
    const orgId = resolveOrganizationId(req);
    await this.sessionIngestion.ingest(orgId, body.samples);
  }

  @Post('rule-hits')
  @HttpCode(204)
  @ApiOperation({ summary: 'Ingest a batch of firewall rule-hit samples (agent push)' })
  @ApiResponse({ status: 204 })
  @RequirePermissions('firewall:ingest:write')
  async ingestRuleHits(@Request() req: any, @Body() body: IngestRuleHitsDto): Promise<void> {
    const orgId = resolveOrganizationId(req);
    await this.ruleHitIngestion.ingest(orgId, body.hits);
  }
}
