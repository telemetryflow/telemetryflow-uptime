import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Injectable, NotFoundException } from "@nestjs/common";
import { GetCockroachdbInstanceByIdQuery } from "./get-cockroachdb-instance-by-id.query";
import { TypeormCockroachdbInstanceRepository } from "../../infrastructure/persistence/repositories/typeorm-cockroachdb-instance.repository";

export interface CockroachdbInstanceDetail {
  id: string;
  name: string;
  clusterId: string;
  description: string;
  host: string;
  sqlPort: number;
  adminPort: number;
  nodes: Record<string, unknown> | null;
  zoneConfigs: Record<string, unknown> | null;
  version: string;
  status: string;
  agentId: string;
  lastSeenAt: Date | null;
  metadata: Record<string, unknown> | null;
  organizationId: string;
  workspaceId: string;
  createdAt: Date;
}

@QueryHandler(GetCockroachdbInstanceByIdQuery)
@Injectable()
export class GetCockroachdbInstanceByIdHandler
  implements IQueryHandler<GetCockroachdbInstanceByIdQuery>
{
  constructor(
    private readonly instanceRepo: TypeormCockroachdbInstanceRepository,
  ) {}

  async execute(query: GetCockroachdbInstanceByIdQuery): Promise<CockroachdbInstanceDetail> {
    const instance = await this.instanceRepo.findById(query.id, query.organizationId);
    if (!instance) {
      throw new NotFoundException(`CockroachDB instance "${query.id}" not found`);
    }

    return {
      id: instance.id,
      name: instance.name,
      clusterId: instance.clusterId,
      description: instance.description,
      host: instance.host,
      sqlPort: instance.sqlPort,
      adminPort: instance.adminPort,
      nodes: instance.nodes,
      zoneConfigs: instance.zoneConfigs,
      version: instance.version,
      status: instance.status,
      agentId: instance.agentId,
      lastSeenAt: instance.lastSeenAt,
      metadata: instance.metadata,
      organizationId: instance.organizationId,
      workspaceId: instance.workspaceId,
      createdAt: instance.createdAt,
    };
  }
}
