import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject, NotFoundException } from '@nestjs/common';
import { UpdateMonitoringRuleCommand } from '../commands/UpdateMonitoringRule.command';
import { NETWORK_DEVICE_REPOSITORY, INetworkDeviceRepository } from '../../domain/repositories/INetworkDeviceRepository';
import { MONITORING_RULE_REPOSITORY, IMonitoringRuleRepository } from '../../domain/repositories/IMonitoringRuleRepository';
import { MonitoringRule } from '../../domain/entities/MonitoringRule';

@CommandHandler(UpdateMonitoringRuleCommand)
export class UpdateMonitoringRuleHandler implements ICommandHandler<UpdateMonitoringRuleCommand> {
  constructor(
    @Inject(MONITORING_RULE_REPOSITORY)
    private readonly ruleRepo: IMonitoringRuleRepository,
    @Inject(NETWORK_DEVICE_REPOSITORY)
    private readonly deviceRepo: INetworkDeviceRepository,
  ) {}

  async execute(cmd: UpdateMonitoringRuleCommand): Promise<void> {
    const existing = await this.ruleRepo.findById(cmd.ruleId);
    // Rules carry no organization; ownership comes from the parent device.
    if (!existing || !(await this.deviceRepo.findById(existing.deviceId, cmd.organizationId))) {
      throw new NotFoundException(`Monitoring rule ${cmd.ruleId} not found`);
    }
    const updated = MonitoringRule.create({
      id: existing.id,
      deviceId: existing.deviceId,
      metric: cmd.metric ?? existing.metric,
      operator: cmd.operator ?? existing.operator,
      threshold: cmd.threshold ?? existing.threshold,
      severity: cmd.severity ?? existing.severity,
      enabled: cmd.enabled ?? existing.enabled,
    });
    await this.ruleRepo.save(updated);
  }
}
