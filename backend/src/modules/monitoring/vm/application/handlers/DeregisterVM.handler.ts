import { CommandHandler, ICommandHandler, EventBus } from '@nestjs/cqrs';
import { Inject, NotFoundException } from '@nestjs/common';
import { DeregisterVMCommand } from '../commands';
import { VMId } from '../../domain/value-objects';
import { IVMRepository, VM_REPOSITORY } from '../../domain/repositories';

@CommandHandler(DeregisterVMCommand)
export class DeregisterVMHandler implements ICommandHandler<DeregisterVMCommand> {
  constructor(
    @Inject(VM_REPOSITORY)
    private readonly vmRepository: IVMRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: DeregisterVMCommand): Promise<void> {
    const vmId = VMId.fromString(command.id);
    const vm = await this.vmRepository.findById(vmId);

    if (!vm) {
      throw new NotFoundException(`VM with ID '${command.id}' not found`);
    }

    // Verify organization ownership
    if (vm.getOrganizationId() !== command.organizationId) {
      throw new NotFoundException(`VM with ID '${command.id}' not found`);
    }

    // Soft delete VM
    await this.vmRepository.softDelete(vmId);

    // Publish domain events
    vm.domainEvents.forEach((event) => this.eventBus.publish(event));
    vm.clearEvents();
  }
}
