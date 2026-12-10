import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject, NotFoundException } from '@nestjs/common';
import { UpdateDetectionRuleCommand } from '../commands/UpdateDetectionRule.command';
import { DETECTION_RULE_REPOSITORY } from '../../domain/repositories/IDetectionRuleRepository';
import type { IDetectionRuleRepository } from '../../domain/repositories/IDetectionRuleRepository';

@CommandHandler(UpdateDetectionRuleCommand)
export class UpdateDetectionRuleHandler implements ICommandHandler<UpdateDetectionRuleCommand> {
  constructor(
    @Inject(DETECTION_RULE_REPOSITORY)
    private readonly ruleRepo: IDetectionRuleRepository,
  ) {}

  async execute(command: UpdateDetectionRuleCommand) {
    const rule = await this.ruleRepo.findById(command.id, command.organizationId);
    if (!rule) throw new NotFoundException(`Detection rule ${command.id} not found`);

    const baselineConfigChanges: any = {};
    if (command.lookbackWeeks !== undefined) baselineConfigChanges.lookbackWeeks = command.lookbackWeeks;
    if (command.temporalSegmentation !== undefined) baselineConfigChanges.temporalSegmentation = command.temporalSegmentation;
    if (command.warningSigma !== undefined) baselineConfigChanges.warningSigma = command.warningSigma;
    if (command.criticalSigma !== undefined) baselineConfigChanges.criticalSigma = command.criticalSigma;
    if (command.minDataPoints !== undefined) baselineConfigChanges.minDataPoints = command.minDataPoints;
    if (command.stddevFloor !== undefined) baselineConfigChanges.stddevFloor = command.stddevFloor;

    rule.update({
      name: command.name,
      metricName: command.metricName,
      signalType: command.signalType,
      detectionMethod: command.detectionMethod,
      createAlertOnAnomaly: command.createAlertOnAnomaly,
      notificationChannelIds: command.notificationChannelIds,
      ...(Object.keys(baselineConfigChanges).length > 0 ? {
        baselineConfig: { ...rule.baselineConfig, ...baselineConfigChanges },
      } : {}),
    });

    return await this.ruleRepo.update(rule);
  }
}
