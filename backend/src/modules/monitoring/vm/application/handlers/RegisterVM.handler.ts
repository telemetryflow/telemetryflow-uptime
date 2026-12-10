import { CommandHandler, ICommandHandler, EventBus } from '@nestjs/cqrs';
import { Inject, ConflictException } from '@nestjs/common';
import { RegisterVMCommand } from '../commands';
import { VirtualMachine } from '../../domain/aggregates';
import { VMProviderEnum, OSTypeEnum } from '../../domain/value-objects';
import { IVMRepository, VM_REPOSITORY } from '../../domain/repositories';

@CommandHandler(RegisterVMCommand)
export class RegisterVMHandler implements ICommandHandler<RegisterVMCommand> {
  constructor(
    @Inject(VM_REPOSITORY)
    private readonly vmRepository: IVMRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: RegisterVMCommand): Promise<string> {
    // Check if VM with same name exists in organization
    const existing = await this.vmRepository.findByName(
      command.name,
      command.organizationId,
    );
    if (existing) {
      throw new ConflictException(`VM with name '${command.name}' already exists`);
    }

    // Create VM
    const vm = VirtualMachine.create({
      name: command.name,
      displayName: command.displayName,
      hostname: command.hostname,
      ipAddresses: command.ipAddresses || [],
      provider: command.provider as unknown as VMProviderEnum,
      instanceType: command.instanceType,
      region: command.region,
      zone: command.zone,
      osType: command.osType as unknown as OSTypeEnum,
      osName: command.osName,
      osVersion: command.osVersion,
      cpuCores: command.cpuCores,
      memoryGb: command.memoryGb,
      diskGb: command.diskGb,
      agentId: command.agentId,
      labels: command.labels || {},
      tags: command.tags || {},
      organizationId: command.organizationId,
      workspaceId: command.workspaceId,
      tenantId: command.tenantId,
    });

    // Save VM
    await this.vmRepository.save(vm);

    // Publish domain events
    vm.domainEvents.forEach((event) => this.eventBus.publish(event));
    vm.clearEvents();

    return vm.getId().getValue();
  }
}
