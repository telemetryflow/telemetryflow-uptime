import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { Inject, NotFoundException } from '@nestjs/common';
import { GetVMQuery } from '../queries';
import { VMResponseDto } from '../dto';
import { VMId } from '../../domain/value-objects';
import { IVMRepository, VM_REPOSITORY } from '../../domain/repositories';

@QueryHandler(GetVMQuery)
export class GetVMHandler implements IQueryHandler<GetVMQuery> {
  constructor(
    @Inject(VM_REPOSITORY)
    private readonly vmRepository: IVMRepository,
  ) {}

  async execute(query: GetVMQuery): Promise<VMResponseDto> {
    const vmId = VMId.fromString(query.id);
    const vm = await this.vmRepository.findById(vmId);

    if (!vm) {
      throw new NotFoundException(`VM with ID '${query.id}' not found`);
    }

    // Verify organization ownership
    if (vm.getOrganizationId() !== query.organizationId) {
      throw new NotFoundException(`VM with ID '${query.id}' not found`);
    }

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
    };
  }
}
