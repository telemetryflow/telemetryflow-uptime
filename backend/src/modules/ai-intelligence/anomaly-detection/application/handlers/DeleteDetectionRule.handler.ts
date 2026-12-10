import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject, NotFoundException } from '@nestjs/common';
import { DeleteDetectionRuleCommand } from '../commands/DeleteDetectionRule.command';
import { DETECTION_RULE_REPOSITORY } from '../../domain/repositories/IDetectionRuleRepository';
import type { IDetectionRuleRepository } from '../../domain/repositories/IDetectionRuleRepository';

@CommandHandler(DeleteDetectionRuleCommand)
export class DeleteDetectionRuleHandler implements ICommandHandler<DeleteDetectionRuleCommand> {
  constructor(
    @Inject(DETECTION_RULE_REPOSITORY)
    private readonly ruleRepo: IDetectionRuleRepository,
  ) {}

  async execute(command: DeleteDetectionRuleCommand): Promise<void> {
    const rule = await this.ruleRepo.findById(command.id, command.organizationId);
    if (!rule) throw new NotFoundException(`Detection rule ${command.id} not found`);
    await this.ruleRepo.delete(command.id, command.organizationId);
  }
}
