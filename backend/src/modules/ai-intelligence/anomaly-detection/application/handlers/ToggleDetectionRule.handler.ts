import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject, NotFoundException } from '@nestjs/common';
import { ToggleDetectionRuleCommand } from '../commands/ToggleDetectionRule.command';
import { DETECTION_RULE_REPOSITORY } from '../../domain/repositories/IDetectionRuleRepository';
import type { IDetectionRuleRepository } from '../../domain/repositories/IDetectionRuleRepository';

@CommandHandler(ToggleDetectionRuleCommand)
export class ToggleDetectionRuleHandler implements ICommandHandler<ToggleDetectionRuleCommand> {
  constructor(
    @Inject(DETECTION_RULE_REPOSITORY)
    private readonly ruleRepo: IDetectionRuleRepository,
  ) {}

  async execute(command: ToggleDetectionRuleCommand) {
    const rule = await this.ruleRepo.findById(command.id, command.organizationId);
    if (!rule) throw new NotFoundException(`Detection rule ${command.id} not found`);

    if (command.enabled) {
      rule.enable();
    } else {
      rule.disable();
    }

    return await this.ruleRepo.update(rule);
  }
}
