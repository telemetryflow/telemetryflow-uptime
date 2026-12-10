import { Controller, Get, Param, UseGuards } from "@nestjs/common";
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";

import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import { CurrentUser } from "@/modules/auth/presentation/decorators/current-user.decorator";
import { AuthenticatedUser } from "@/modules/auth/interfaces/jwt-payload.interface";
import { requireOrgId } from "@/shared/utils/org-resolver";

import { KubernetesStateService } from "../../application/services/KubernetesStateService";

/**
 * Read endpoints for the Helm Releases, Network Policy and Resource Topology
 * pages. Org-scoped from the JWT; a cluster id is always required.
 */
@ApiTags("Kubernetes State")
@Controller("monitoring/kubernetes")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class KubernetesStateController {
  constructor(private readonly service: KubernetesStateService) {}

  @Get("clusters/:clusterId/helm-releases")
  @RequirePermissions("monitoring:kubernetes:read")
  @ApiOperation({ summary: "List Helm releases in a cluster" })
  @ApiResponse({ status: 200, description: "Helm releases" })
  async helmReleases(
    @CurrentUser() user: AuthenticatedUser,
    @Param("clusterId") clusterId: string,
  ) {
    const orgId = requireOrgId(user);
    const items = await this.service.listHelmReleases(orgId, clusterId);
    return { items, total: items.length };
  }

  @Get("clusters/:clusterId/network-policies")
  @RequirePermissions("monitoring:kubernetes:read")
  @ApiOperation({ summary: "List NetworkPolicies in a cluster" })
  @ApiResponse({ status: 200, description: "NetworkPolicies" })
  async networkPolicies(
    @CurrentUser() user: AuthenticatedUser,
    @Param("clusterId") clusterId: string,
  ) {
    const orgId = requireOrgId(user);
    const items = await this.service.listNetworkPolicies(orgId, clusterId);
    return { items, total: items.length };
  }

  @Get("clusters/:clusterId/resource-topology")
  @RequirePermissions("monitoring:kubernetes:read")
  @ApiOperation({ summary: "Per-workload resource footprint (CPU/mem)" })
  @ApiResponse({ status: 200, description: "Resource topology rows" })
  async resourceTopology(
    @CurrentUser() user: AuthenticatedUser,
    @Param("clusterId") clusterId: string,
  ) {
    const orgId = requireOrgId(user);
    const items = await this.service.getResourceTopology(orgId, clusterId);
    return { items, total: items.length };
  }
}
