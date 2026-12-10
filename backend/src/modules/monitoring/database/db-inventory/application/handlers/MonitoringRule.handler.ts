import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import { v4 as uuidv4 } from "uuid";
import { CreateMonitoringRuleCommand } from "../commands/CreateMonitoringRule.command";
import { UpdateMonitoringRuleCommand } from "../commands/UpdateMonitoringRule.command";
import { DeleteMonitoringRuleCommand } from "../commands/DeleteMonitoringRule.command";
import {
  IDatabaseInstanceRepository,
  DATABASE_INSTANCE_REPOSITORY,
} from "../../domain/repositories/IDatabaseInstanceRepository";
import {
  IMonitoringRuleRepository,
  MONITORING_RULE_REPOSITORY,
} from "../../domain/repositories/IMonitoringRuleRepository";
import { DatabaseInstanceId } from "../../domain/value-objects/DatabaseInstanceId";
import { MonitoringRule } from "../../domain/entities/MonitoringRule";
import { RuleOperator } from "../../domain/value-objects/RuleOperator";
import { RuleSeverity } from "../../domain/value-objects/RuleSeverity";

@CommandHandler(CreateMonitoringRuleCommand)
export class CreateMonitoringRuleHandler implements ICommandHandler<CreateMonitoringRuleCommand> {
  constructor(
    @Inject(DATABASE_INSTANCE_REPOSITORY)
    private readonly instanceRepo: IDatabaseInstanceRepository,
    @Inject(MONITORING_RULE_REPOSITORY)
    private readonly ruleRepo: IMonitoringRuleRepository,
  ) {}

  async execute(cmd: CreateMonitoringRuleCommand) {
    const instance = await this.instanceRepo.findById(
      DatabaseInstanceId.create(cmd.instanceId),
    );
    if (!instance || instance.organizationId !== cmd.organizationId) {
      throw new NotFoundException("Instance not found");
    }

    const rule = MonitoringRule.create({
      id: uuidv4(),
      instanceId: cmd.instanceId,
      metricName: cmd.metricName,
      operator: cmd.operator as RuleOperator,
      threshold: cmd.threshold,
      durationSeconds: cmd.durationSeconds ?? 60,
      severity: (cmd.severity ?? "warning") as RuleSeverity,
      enabled: true,
      notificationChannelIds: cmd.notificationChannelIds ?? [],
      cooldownSeconds: cmd.cooldownSeconds ?? 300,
      description: cmd.description,
      organizationId: cmd.organizationId,
    });

    await this.ruleRepo.save(rule);
    return { id: rule.id };
  }
}

@CommandHandler(UpdateMonitoringRuleCommand)
export class UpdateMonitoringRuleHandler implements ICommandHandler<UpdateMonitoringRuleCommand> {
  constructor(
    @Inject(MONITORING_RULE_REPOSITORY)
    private readonly ruleRepo: IMonitoringRuleRepository,
  ) {}

  async execute(cmd: UpdateMonitoringRuleCommand) {
    const rule = await this.ruleRepo.findById(cmd.ruleId);
    if (!rule || rule.organizationId !== cmd.organizationId) {
      throw new NotFoundException("Rule not found");
    }

    rule.update({
      metricName: cmd.metricName,
      operator: cmd.operator as RuleOperator | undefined,
      threshold: cmd.threshold,
      durationSeconds: cmd.durationSeconds,
      severity: cmd.severity as RuleSeverity | undefined,
      enabled: cmd.enabled,
      notificationChannelIds: cmd.notificationChannelIds,
      cooldownSeconds: cmd.cooldownSeconds,
      description: cmd.description,
    });

    await this.ruleRepo.save(rule);
    return { id: rule.id };
  }
}

@CommandHandler(DeleteMonitoringRuleCommand)
export class DeleteMonitoringRuleHandler implements ICommandHandler<DeleteMonitoringRuleCommand> {
  constructor(
    @Inject(MONITORING_RULE_REPOSITORY)
    private readonly ruleRepo: IMonitoringRuleRepository,
  ) {}

  async execute(cmd: DeleteMonitoringRuleCommand) {
    const rule = await this.ruleRepo.findById(cmd.ruleId);
    if (!rule || rule.organizationId !== cmd.organizationId) {
      throw new NotFoundException("Rule not found");
    }
    await this.ruleRepo.softDelete(cmd.ruleId);
  }
}
