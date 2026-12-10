import { Controller, Get, Query, Request, UseGuards } from '@nestjs/common';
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

import { TopologyQueryService } from '../../application/services/TopologyQueryService';
import { RelationshipsQueryDto } from '../dto/request.dto';

@ApiTags('Kubernetes Topology')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('kubernetes')
export class KubernetesRelationshipsController {
  constructor(private readonly queryService: TopologyQueryService) {}

  @Get('relationships')
  @ApiOperation({ summary: 'Computed relationships for a single Kubernetes resource' })
  @ApiResponse({ status: 200 })
  @RequirePermissions('k8s:topology:read')
  getRelationships(@Request() req: any, @Query() query: RelationshipsQueryDto) {
    const orgId = resolveOrganizationId(req);
    return this.queryService.getRelationships({
      organizationId: orgId,
      clusterId: query.clusterId,
      namespace: query.namespace,
      kind: query.kind,
      name: query.name,
    });
  }
}
