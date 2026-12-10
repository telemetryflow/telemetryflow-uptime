import { CommandHandler, ICommandHandler, EventBus } from '@nestjs/cqrs';
import { Inject, NotFoundException } from '@nestjs/common';
import { RecordVMHeartbeatCommand } from '../commands';
import { VMId } from '../../domain/value-objects';
import { IVMRepository, VM_REPOSITORY } from '../../domain/repositories';

@CommandHandler(RecordVMHeartbeatCommand)
export class RecordVMHeartbeatHandler implements ICommandHandler<RecordVMHeartbeatCommand> {
  constructor(
    @Inject(VM_REPOSITORY)
    private readonly vmRepository: IVMRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: RecordVMHeartbeatCommand): Promise<void> {
    const vmId = VMId.fromString(command.id);
    const vm = await this.vmRepository.findById(vmId);

    if (!vm) {
      throw new NotFoundException(`VM with ID '${command.id}' not found`);
    }

    // Verify organization ownership
    if (vm.getOrganizationId() !== command.organizationId) {
      throw new NotFoundException(`VM with ID '${command.id}' not found`);
    }

    // Record heartbeat
    vm.recordHeartbeat();

    // Save VM
    await this.vmRepository.save(vm);

    // Publish domain events
    vm.domainEvents.forEach((event) => this.eventBus.publish(event));
    vm.clearEvents();
  }
}
