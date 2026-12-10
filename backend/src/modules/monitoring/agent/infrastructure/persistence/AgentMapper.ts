import { Agent } from "../../domain/aggregates";
import { AgentEntity } from "./entities";

export class AgentMapper {
  static toDomain(entity: AgentEntity): Agent {
    return Agent.reconstitute({
      id: entity.id,
      name: entity.name,
      type: entity.type,
      host: entity.host,
      port: entity.port,
      status: entity.status,
      version: entity.version,
      labels: entity.labels || {},
      config: entity.config || {},
      lastHeartbeat: entity.lastHeartbeat,
      organizationId: entity.organizationId,
      workspaceId: entity.workspaceId,
      tenantId: entity.tenantId,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
      deletedAt: entity.deletedAt,
    });
  }

  static toEntity(agent: Agent): Partial<AgentEntity> {
    return {
      id: agent.getId().getValue(),
      name: agent.getName(),
      type: agent.getType().getValue(),
      host: agent.getHost(),
      port: agent.getPort(),
      status: agent.getStatus().getValue(),
      version: agent.getVersion(),
      labels: agent.getLabels(),
      config: agent.getConfig(),
      lastHeartbeat: agent.getLastHeartbeat(),
      organizationId: agent.getOrganizationId(),
      workspaceId: agent.getWorkspaceId(),
      tenantId: agent.getTenantId(),
      createdAt: agent.getCreatedAt(),
      updatedAt: agent.getUpdatedAt(),
      deletedAt: agent.getDeletedAt(),
    };
  }
}
