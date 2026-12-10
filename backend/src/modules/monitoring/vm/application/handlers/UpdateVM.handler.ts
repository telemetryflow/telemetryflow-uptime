import { CommandHandler, ICommandHandler, EventBus } from '@nestjs/cqrs';
import { Inject, NotFoundException } from '@nestjs/common';
import { UpdateVMCommand } from '../commands';
import { VMId } from '../../domain/value-objects';
import { IVMRepository, VM_REPOSITORY } from '../../domain/repositories';

@CommandHandler(UpdateVMCommand)
export class UpdateVMHandler implements ICommandHandler<UpdateVMCommand> {
  constructor(
    @Inject(VM_REPOSITORY)
    private readonly vmRepository: IVMRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: UpdateVMCommand): Promise<void> {
    const vmId = VMId.fromString(command.id);
    const vm = await this.vmRepository.findById(vmId);

    if (!vm) {
      throw new NotFoundException(`VM with ID '${command.id}' not found`);
    }

    // Verify organization ownership
    if (vm.getOrganizationId() !== command.organizationId) {
      throw new NotFoundException(`VM with ID '${command.id}' not found`);
    }

    // Update VM
    vm.update({
      name: command.name,
      displayName: command.displayName,
      hostname: command.hostname,
      ipAddresses: command.ipAddresses,
      instanceType: command.instanceType,
      region: command.region,
      zone: command.zone,
      osName: command.osName,
      osVersion: command.osVersion,
      cpuCores: command.cpuCores,
      memoryGb: command.memoryGb,
      diskGb: command.diskGb,
      agentId: command.agentId,
      labels: command.labels,
      tags: command.tags,
    });

    // Save VM
    await this.vmRepository.save(vm);

    // Publish domain events
    vm.domainEvents.forEach((event) => this.eventBus.publish(event));
    vm.clearEvents();
  }
}
