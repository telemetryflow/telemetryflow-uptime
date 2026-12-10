import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject, NotFoundException } from '@nestjs/common';
import { TriggerBaselineComputeCommand } from '../commands/TriggerBaselineCompute.command';
import { DETECTION_RULE_REPOSITORY } from '../../domain/repositories/IDetectionRuleRepository';
import type { IDetectionRuleRepository } from '../../domain/repositories/IDetectionRuleRepository';
import { BaselineComputationService } from '../services/BaselineComputation.service';

@CommandHandler(TriggerBaselineComputeCommand)
export class TriggerBaselineComputeHandler implements ICommandHandler<TriggerBaselineComputeCommand> {
  constructor(
    @Inject(DETECTION_RULE_REPOSITORY)
    private readonly ruleRepo: IDetectionRuleRepository,
    private readonly baselineService: BaselineComputationService,
  ) {}

  async execute(command: TriggerBaselineComputeCommand) {
    const rule = await this.ruleRepo.findById(command.id, command.organizationId);
    if (!rule) throw new NotFoundException(`Detection rule ${command.id} not found`);

    rule.updateBaseline('computing');
    await this.ruleRepo.update(rule);

    try {
      const segments = await this.baselineService.computeBaseline(rule);
      rule.updateBaseline(segments.length > 0 ? 'ready' : 'stale');
    } catch {
      rule.updateBaseline('stale');
    }

    return await this.ruleRepo.update(rule);
  }
}
