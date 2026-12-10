import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject, BadRequestException } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import { CreateDetectionRuleCommand } from '../commands/CreateDetectionRule.command';
import { DETECTION_RULE_REPOSITORY } from '../../domain/repositories/IDetectionRuleRepository';
import type { IDetectionRuleRepository } from '../../domain/repositories/IDetectionRuleRepository';
import { DetectionRule } from '../../domain/aggregates/DetectionRule';

/**
 * Hard ceiling on active detection rules per organization. The anomaly
 * evaluation scheduler fires one (ClickHouse-heavy) query per rule every
 * minute, so an unbounded rule count is a DoS-amplification vector against the
 * ClickHouse cluster. Cap it at creation time. Tunable via
 * AI_INTEL_MAX_DETECTION_RULES_PER_ORG (default 100).
 */
const DEFAULT_MAX_RULES_PER_ORG = 100;

function maxRulesPerOrg(): number {
  const parsed = Number(process.env.AI_INTEL_MAX_DETECTION_RULES_PER_ORG);
  return Number.isFinite(parsed) && parsed > 0
    ? Math.floor(parsed)
    : DEFAULT_MAX_RULES_PER_ORG;
}

@CommandHandler(CreateDetectionRuleCommand)
export class CreateDetectionRuleHandler implements ICommandHandler<CreateDetectionRuleCommand> {
  constructor(
    @Inject(DETECTION_RULE_REPOSITORY)
    private readonly ruleRepo: IDetectionRuleRepository,
  ) {}

  async execute(command: CreateDetectionRuleCommand) {
    // Enforce the per-organization rule-count cap before creating a new rule.
    const cap = maxRulesPerOrg();
    const { total } = await this.ruleRepo.findAll(command.organizationId, 1, 1);
    if (total >= cap) {
      throw new BadRequestException(
        `Detection rule limit reached for this organization (max ${cap}). ` +
          `Delete an existing rule or raise AI_INTEL_MAX_DETECTION_RULES_PER_ORG.`,
      );
    }

    const rule = new DetectionRule({
      id: uuidv4(),
      organizationId: command.organizationId,
      workspaceId: command.workspaceId,
      name: command.name,
      metricName: command.metricName,
      signalType: command.signalType,
      detectionMethod: command.detectionMethod,
      baselineConfig: {
        lookbackWeeks: command.lookbackWeeks,
        temporalSegmentation: command.temporalSegmentation,
        warningSigma: command.warningSigma,
        criticalSigma: command.criticalSigma,
        minDataPoints: command.minDataPoints,
        stddevFloor: command.stddevFloor,
      },
      createAlertOnAnomaly: command.createAlertOnAnomaly,
      notificationChannelIds: command.notificationChannelIds ?? [],
      state: 'initializing',
      baselineStatus: 'pending',
    });

    return await this.ruleRepo.save(rule);
  }
}
