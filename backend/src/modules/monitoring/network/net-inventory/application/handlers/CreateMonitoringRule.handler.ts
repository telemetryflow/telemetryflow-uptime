import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject, NotFoundException } from '@nestjs/common';
import { CreateMonitoringRuleCommand } from '../commands/CreateMonitoringRule.command';
import { NETWORK_DEVICE_REPOSITORY, INetworkDeviceRepository } from '../../domain/repositories/INetworkDeviceRepository';
import { MONITORING_RULE_REPOSITORY, IMonitoringRuleRepository } from '../../domain/repositories/IMonitoringRuleRepository';
import { MonitoringRule } from '../../domain/entities/MonitoringRule';

@CommandHandler(CreateMonitoringRuleCommand)
export class CreateMonitoringRuleHandler implements ICommandHandler<CreateMonitoringRuleCommand> {
  constructor(
    @Inject(NETWORK_DEVICE_REPOSITORY)
    private readonly deviceRepo: INetworkDeviceRepository,
    @Inject(MONITORING_RULE_REPOSITORY)
    private readonly ruleRepo: IMonitoringRuleRepository,
  ) {}

  async execute(cmd: CreateMonitoringRuleCommand): Promise<{ id: string }> {
    const device = await this.deviceRepo.findById(cmd.deviceId, cmd.organizationId);
    if (!device) {
      throw new NotFoundException(`Network device ${cmd.deviceId} not found`);
    }
    const rule = MonitoringRule.new(cmd.deviceId, cmd.metric, cmd.operator, cmd.threshold, cmd.severity);
    await this.ruleRepo.save(rule);
    return { id: rule.id };
  }
}
