import { QueryHandler, IQueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { ListVMsQuery } from '../queries';
import { VMListResponseDto, VMResponseDto } from '../dto';
import { IVMRepository, VM_REPOSITORY } from '../../domain/repositories';

@QueryHandler(ListVMsQuery)
export class ListVMsHandler implements IQueryHandler<ListVMsQuery> {
  constructor(
    @Inject(VM_REPOSITORY)
    private readonly vmRepository: IVMRepository,
  ) {}

  async execute(query: ListVMsQuery): Promise<VMListResponseDto> {
    const result = await this.vmRepository.findAll(
      {
        organizationId: query.organizationId,
        workspaceId: query.workspaceId,
        tenantId: query.tenantId,
        provider: query.provider,
        status: query.status,
        osType: query.osType,
        name: query.name,
      },
      {
        page: query.page,
        limit: query.limit,
      },
    );

    const vms: VMResponseDto[] = result.vms.map((vm) => ({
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
    }));

    return {
      vms,
      total: result.total,
      page: result.page,
      limit: result.limit,
      totalPages: result.totalPages,
    };
  }
}
