import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  IDeploymentRepository,
  DEPLOYMENT_REPOSITORY,
  DeploymentListFilter,
} from "../../domain/repositories/IDeploymentRepository";
import {
  IDeploymentEventReadRepository,
  DEPLOYMENT_EVENT_READ_REPOSITORY,
  DeploymentMarker,
} from "../../domain/repositories/IDeploymentEventReadRepository";
import { DeploymentEventRow } from "../../domain/repositories/IDeploymentEventWriteRepository";
import { DeploymentRecord } from "../../domain/types";

/**
 * DeploymentQueryService — the deployment read/query path (guidelines §2/§5).
 * Tenant-scoped reads of current state, a single deployment's timeline, and
 * chart markers. Thin: delegates to the repositories.
 */
@Injectable()
export class DeploymentQueryService {
  constructor(
    @Inject(DEPLOYMENT_REPOSITORY)
    private readonly deployments: IDeploymentRepository,
    @Inject(DEPLOYMENT_EVENT_READ_REPOSITORY)
    private readonly timeline: IDeploymentEventReadRepository,
  ) {}

  list(
    filter: DeploymentListFilter,
  ): Promise<{ items: DeploymentRecord[]; total: number }> {
    return this.deployments.list(filter);
  }

  async getById(tenantId: string, id: string): Promise<DeploymentRecord> {
    const record = await this.deployments.findById(tenantId, id);
    if (!record) throw new NotFoundException("Deployment not found");
    return record;
  }

  async getTimeline(
    tenantId: string,
    deploymentId: string,
  ): Promise<DeploymentEventRow[]> {
    // Confirm the deployment exists + belongs to the tenant before reading CH.
    await this.getById(tenantId, deploymentId);
    return this.timeline.timeline(tenantId, deploymentId);
  }

  markers(params: {
    tenantId: string;
    service?: string;
    environment?: string;
    fromTime: string;
    toTime: string;
    limit: number;
  }): Promise<DeploymentMarker[]> {
    return this.timeline.markers(params);
  }
}
