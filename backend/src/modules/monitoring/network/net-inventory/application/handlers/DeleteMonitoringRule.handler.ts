import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject, NotFoundException } from '@nestjs/common';
import { DeleteMonitoringRuleCommand } from '../commands/DeleteMonitoringRule.command';
import { NETWORK_DEVICE_REPOSITORY, INetworkDeviceRepository } from '../../domain/repositories/INetworkDeviceRepository';
import { MONITORING_RULE_REPOSITORY, IMonitoringRuleRepository } from '../../domain/repositories/IMonitoringRuleRepository';

@CommandHandler(DeleteMonitoringRuleCommand)
export class DeleteMonitoringRuleHandler implements ICommandHandler<DeleteMonitoringRuleCommand> {
  constructor(
    @Inject(MONITORING_RULE_REPOSITORY)
    private readonly ruleRepo: IMonitoringRuleRepository,
    @Inject(NETWORK_DEVICE_REPOSITORY)
    private readonly deviceRepo: INetworkDeviceRepository,
  ) {}

  async execute(cmd: DeleteMonitoringRuleCommand): Promise<void> {
    const existing = await this.ruleRepo.findById(cmd.ruleId);
    // Rules carry no organization; ownership comes from the parent device.
    if (!existing || !(await this.deviceRepo.findById(existing.deviceId, cmd.organizationId))) {
      throw new NotFoundException(`Monitoring rule ${cmd.ruleId} not found`);
    }
    await this.ruleRepo.delete(cmd.ruleId);
  }
}
