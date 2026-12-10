import { VirtualMachine } from "../../domain/aggregates";
import {
  VMProviderEnum,
  VMStatusEnum,
  OSTypeEnum,
} from "../../domain/value-objects";
import { VirtualMachineEntity } from "./entities";

export class VMMapper {
  static toDomain(entity: VirtualMachineEntity): VirtualMachine {
    return VirtualMachine.reconstitute({
      id: entity.id,
      name: entity.name,
      displayName: entity.displayName,
      hostname: entity.hostname,
      ipAddresses: entity.ipAddresses || [],
      provider: entity.provider as VMProviderEnum,
      instanceType: entity.instanceType,
      region: entity.region,
      zone: entity.zone,
      status: entity.status as VMStatusEnum,
      osType: entity.osType as OSTypeEnum,
      osName: entity.osName,
      osVersion: entity.osVersion,
      cpuCores: entity.cpuCores,
      memoryGb: entity.memoryGb ? Number(entity.memoryGb) : undefined,
      diskGb: entity.diskGb ? Number(entity.diskGb) : undefined,
      agentId: entity.agentId,
      labels: entity.labels || {},
      tags: entity.tags || {},
      organizationId: entity.organizationId,
      workspaceId: entity.workspaceId,
      tenantId: entity.tenantId,
      lastSeen: entity.lastSeen,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
      deletedAt: entity.deletedAt,
    });
  }

  static toEntity(vm: VirtualMachine): Partial<VirtualMachineEntity> {
    return {
      id: vm.getId().getValue(),
      name: vm.getName(),
      displayName: vm.getDisplayName(),
      hostname: vm.getHostname(),
      ipAddresses: vm.getIpAddresses(),
      provider: vm.getProvider(),
      instanceType: vm.getInstanceType(),
      region: vm.getRegion(),
      zone: vm.getZone(),
      status: vm.getStatus(),
      osType: vm.getOsType(),
      osName: vm.getOsName(),
      osVersion: vm.getOsVersion(),
      cpuCores: vm.getCpuCores(),
      memoryGb: vm.getMemoryGb(),
      diskGb: vm.getDiskGb(),
      agentId: vm.getAgentId(),
      labels: vm.getLabels(),
      tags: vm.getTags(),
      organizationId: vm.getOrganizationId(),
      workspaceId: vm.getWorkspaceId(),
      tenantId: vm.getTenantId(),
      lastSeen: vm.getLastSeen(),
      createdAt: vm.getCreatedAt(),
      updatedAt: vm.getUpdatedAt(),
      deletedAt: vm.getDeletedAt(),
    };
  }
}
