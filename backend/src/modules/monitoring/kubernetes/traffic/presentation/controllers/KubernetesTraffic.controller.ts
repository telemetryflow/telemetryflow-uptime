import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';

import { JwtAuthGuard } from '@/modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/modules/auth/guards/permissions.guard';
import { RequirePermissions } from '@/modules/auth/decorators/permissions.decorator';
import { resolveOrganizationId } from '@/shared/utils/org-resolver';

import { TrafficIngestionService } from '../../infrastructure/services/TrafficIngestionService';
import { TrafficQueryService } from '../../application/services/TrafficQueryService';
import {
  DnsQueryDto,
  DropsQueryDto,
  FlowsQueryDto,
  IngestFlowsDto,
  OverviewQueryDto,
  ReportSourcesDto,
  SourcesQueryDto,
  TopPathsQueryDto,
} from '../dto/request.dto';

@ApiTags('Kubernetes Traffic')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('kubernetes/traffic')
export class KubernetesTrafficController {
  constructor(
    private readonly ingestion: TrafficIngestionService,
    private readonly queryService: TrafficQueryService,
  ) {}

  // ── Ingestion (agent push) ──────────────────────────────────────────────────
  @Post('flows')
  @HttpCode(204)
  @ApiOperation({ summary: 'Ingest a batch of K8s traffic flows (agent push)' })
  @ApiResponse({ status: 204 })
  @RequirePermissions('k8s:traffic:ingest')
  async ingestFlows(@Request() req: any, @Body() body: IngestFlowsDto): Promise<void> {
    const orgId = resolveOrganizationId(req);
    const tenantId = req?.user?.tenantId ?? '';
    await this.ingestion.ingestFlows(orgId, body.clusterId, tenantId, body.flows);
  }

  @Post('sources')
  @HttpCode(204)
  @ApiOperation({ summary: 'Report the latest traffic-source detection for a cluster (agent push)' })
  @ApiResponse({ status: 204 })
  @RequirePermissions('k8s:traffic:ingest')
  async reportSources(@Request() req: any, @Body() body: ReportSourcesDto): Promise<void> {
    const orgId = resolveOrganizationId(req);
    const tenantId = req?.user?.tenantId ?? undefined;
    await this.ingestion.reportSources(orgId, tenantId, {
      clusterId: body.clusterId,
      active: body.active,
      detected: body.detected.map((d) => ({
        name: d.name,
        status: d.status,
        version: d.version,
        native: d.native ?? false,
        message: d.message,
      })),
      notDetected: body.notDetected,
      recommended: body.recommended ?? null,
      clusterInfo: body.clusterInfo ?? null,
    });
  }

  // ── Reads ────────────────────────────────────────────────────────────────────
  @Get('sources')
  @ApiOperation({ summary: 'Latest traffic-source detection report for a cluster' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('k8s:traffic:read')
  getSources(@Request() req: any, @Query() query: SourcesQueryDto) {
    const orgId = resolveOrganizationId(req);
    return this.queryService.getSources(orgId, query.clusterId);
  }

  @Get('flows')
  @ApiOperation({ summary: 'Aggregated service-pair flows for a cluster' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('k8s:traffic:read')
  getFlows(@Request() req: any, @Query() query: FlowsQueryDto) {
    const orgId = resolveOrganizationId(req);
    return this.queryService.getFlows({
      organizationId: orgId,
      clusterId: query.clusterId,
      namespace: query.namespace,
      from: query.from,
      to: query.to,
      limit: query.limit,
      offset: query.offset,
    });
  }

  @Get('top-paths')
  @ApiOperation({ summary: 'Top HTTP method+path combinations by request count' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('k8s:traffic:read')
  getTopPaths(@Request() req: any, @Query() query: TopPathsQueryDto) {
    const orgId = resolveOrganizationId(req);
    return this.queryService.getTopPaths({
      organizationId: orgId,
      clusterId: query.clusterId,
      from: query.from,
      to: query.to,
      limit: query.limit,
    });
  }

  @Get('dns')
  @ApiOperation({ summary: 'Top DNS queries with rcode + NXDOMAIN counts' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('k8s:traffic:read')
  getDns(@Request() req: any, @Query() query: DnsQueryDto) {
    const orgId = resolveOrganizationId(req);
    return this.queryService.getDns({
      organizationId: orgId,
      clusterId: query.clusterId,
      from: query.from,
      to: query.to,
      limit: query.limit,
    });
  }

  @Get('drops')
  @ApiOperation({ summary: 'Top dropped-flow source/dest pairs by drop reason' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('k8s:traffic:read')
  getDrops(@Request() req: any, @Query() query: DropsQueryDto) {
    const orgId = resolveOrganizationId(req);
    return this.queryService.getDrops({
      organizationId: orgId,
      clusterId: query.clusterId,
      from: query.from,
      to: query.to,
      limit: query.limit,
    });
  }

  @Get('overview')
  @ApiOperation({ summary: 'Traffic overview summary + top talkers for a cluster' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('k8s:traffic:read')
  getOverview(@Request() req: any, @Query() query: OverviewQueryDto) {
    const orgId = resolveOrganizationId(req);
    return this.queryService.getOverview({
      organizationId: orgId,
      clusterId: query.clusterId,
      from: query.from,
      to: query.to,
    });
  }
}
