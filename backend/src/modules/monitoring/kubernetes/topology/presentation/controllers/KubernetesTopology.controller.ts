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

import { TopologySnapshotIngestionService } from '../../infrastructure/services/TopologySnapshotIngestionService';
import { TopologyQueryService } from '../../application/services/TopologyQueryService';
import { SnapshotResource } from '../../domain/model/TopologyTypes';
import {
  GetTopologyQueryDto,
  IngestSnapshotDto,
  NeighborhoodQueryDto,
  PolicyEffectQueryDto,
  TopologyDiffQueryDto,
} from '../dto/request.dto';

@ApiTags('Kubernetes Topology')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('kubernetes/topology')
export class KubernetesTopologyController {
  constructor(
    private readonly ingestion: TopologySnapshotIngestionService,
    private readonly queryService: TopologyQueryService,
  ) {}

  // ── Ingestion (agent push) ──────────────────────────────────────────────────
  @Post('snapshots')
  @HttpCode(204)
  @ApiOperation({ summary: 'Ingest a Kubernetes topology snapshot (agent push)' })
  @ApiResponse({ status: 204 })
  @RequirePermissions('k8s:topology:ingest')
  async ingest(@Request() req: any, @Body() body: IngestSnapshotDto): Promise<void> {
    const orgId = resolveOrganizationId(req);
    const tenantId = req?.user?.tenantId ?? '';
    await this.ingestion.ingest(
      orgId,
      {
        clusterId: body.clusterId,
        viewMode: body.viewMode,
        resources: body.resources as unknown as SnapshotResource[],
      },
      tenantId,
    );
  }

  // ── Reads ────────────────────────────────────────────────────────────────────
  @Get()
  @ApiOperation({ summary: 'Latest-or-asOf topology graph for a cluster' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('k8s:topology:read')
  getTopology(@Request() req: any, @Query() query: GetTopologyQueryDto) {
    const orgId = resolveOrganizationId(req);
    const namespaces = query.namespace
      ? query.namespace.split(',').map((s) => s.trim()).filter(Boolean)
      : undefined;
    return this.queryService.getTopology({
      organizationId: orgId,
      clusterId: query.clusterId,
      namespaces,
      policyEffect: query.policyEffect,
      asOf: query.asOf,
    });
  }

  @Get('neighborhood')
  @ApiOperation({ summary: 'N-hop sub-graph around a node' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('k8s:topology:read')
  getNeighborhood(@Request() req: any, @Query() query: NeighborhoodQueryDto) {
    const orgId = resolveOrganizationId(req);
    return this.queryService.getNeighborhood({
      organizationId: orgId,
      nodeId: query.nodeId,
      depth: query.depth ?? 1,
    });
  }

  @Get('policy-effect')
  @ApiOperation({ summary: 'NetworkPolicy verdict matrix for a target workload' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('k8s:policy-effect:read')
  getPolicyEffect(@Request() req: any, @Query() query: PolicyEffectQueryDto) {
    const orgId = resolveOrganizationId(req);
    return this.queryService.getPolicyEffect({
      organizationId: orgId,
      clusterId: query.clusterId,
      namespace: query.namespace,
      workload: query.workload,
    });
  }

  @Get('diff')
  @ApiOperation({ summary: 'Diff two topology snapshots (added/removed/changed)' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('k8s:topology:diff:read')
  getDiff(@Request() req: any, @Query() query: TopologyDiffQueryDto) {
    const orgId = resolveOrganizationId(req);
    return this.queryService.getDiff({
      organizationId: orgId,
      clusterId: query.clusterId,
      from: query.from,
      to: query.to,
    });
  }
}
