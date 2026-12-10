/**
 * Cardinality — governance command + query handlers (Wave 6).
 *
 * Thin CQRS handlers over the agent dimension policy + budget repositories.
 * Policy payloads are validated (safe attributes/regex, bounded sizes) before
 * persistence. `organizationId` is always the resolved context org.
 */
import {
  CommandHandler,
  ICommandHandler,
  QueryHandler,
  IQueryHandler,
} from "@nestjs/cqrs";
import { Inject, BadRequestException, NotFoundException } from "@nestjs/common";
import {
  AGENT_DIMENSION_POLICY_REPOSITORY,
  type IAgentDimensionPolicyRepository,
} from "../../domain/repositories/IAgentDimensionPolicyRepository";
import {
  CARDINALITY_BUDGET_REPOSITORY,
  type ICardinalityBudgetRepository,
} from "../../domain/repositories/ICardinalityBudgetRepository";
import {
  validatePolicyPayload,
  PolicyValidationError,
} from "../services/policy-validation";
import {
  CreateAgentDimensionPolicyCommand,
  SetPolicyRolloutStatusCommand,
  DeactivateAgentDimensionPolicyCommand,
  UpsertCardinalityBudgetCommand,
  DeleteCardinalityBudgetCommand,
} from "../commands/CardinalityGovernanceCommands";
import {
  ListAgentDimensionPoliciesQuery,
  GetAgentDimensionPolicyQuery,
  GetDistributedPoliciesQuery,
  ListCardinalityBudgetsQuery,
} from "../queries/CardinalityGovernanceQueries";

// ─── Commands ────────────────────────────────────────────────────────────────

@CommandHandler(CreateAgentDimensionPolicyCommand)
export class CreateAgentDimensionPolicyHandler
  implements ICommandHandler<CreateAgentDimensionPolicyCommand>
{
  constructor(
    @Inject(AGENT_DIMENSION_POLICY_REPOSITORY)
    private readonly repo: IAgentDimensionPolicyRepository,
  ) {}

  async execute(command: CreateAgentDimensionPolicyCommand) {
    let payload;
    try {
      payload = validatePolicyPayload({
        allowlist: command.allowlist,
        caps: command.caps,
        normalizationRules: command.normalizationRules,
      });
    } catch (error) {
      if (error instanceof PolicyValidationError) {
        throw new BadRequestException(error.message);
      }
      throw error;
    }
    return this.repo.create({
      organizationId: command.organizationId,
      collectorCapability: command.collectorCapability,
      allowlist: payload.allowlist,
      caps: payload.caps,
      normalizationRules: payload.normalizationRules,
      rolloutStatus: command.rolloutStatus,
    });
  }
}

@CommandHandler(SetPolicyRolloutStatusCommand)
export class SetPolicyRolloutStatusHandler
  implements ICommandHandler<SetPolicyRolloutStatusCommand>
{
  constructor(
    @Inject(AGENT_DIMENSION_POLICY_REPOSITORY)
    private readonly repo: IAgentDimensionPolicyRepository,
  ) {}

  async execute(command: SetPolicyRolloutStatusCommand) {
    const updated = await this.repo.setRolloutStatus(
      command.organizationId,
      command.policyId,
      command.rolloutStatus,
    );
    if (!updated) {
      throw new NotFoundException(`Policy ${command.policyId} not found`);
    }
    return updated;
  }
}

@CommandHandler(DeactivateAgentDimensionPolicyCommand)
export class DeactivateAgentDimensionPolicyHandler
  implements ICommandHandler<DeactivateAgentDimensionPolicyCommand>
{
  constructor(
    @Inject(AGENT_DIMENSION_POLICY_REPOSITORY)
    private readonly repo: IAgentDimensionPolicyRepository,
  ) {}

  async execute(command: DeactivateAgentDimensionPolicyCommand) {
    const ok = await this.repo.deactivate(
      command.organizationId,
      command.policyId,
    );
    if (!ok) {
      throw new NotFoundException(`Policy ${command.policyId} not found`);
    }
    return { id: command.policyId, deactivated: true };
  }
}

@CommandHandler(UpsertCardinalityBudgetCommand)
export class UpsertCardinalityBudgetHandler
  implements ICommandHandler<UpsertCardinalityBudgetCommand>
{
  constructor(
    @Inject(CARDINALITY_BUDGET_REPOSITORY)
    private readonly repo: ICardinalityBudgetRepository,
  ) {}

  async execute(command: UpsertCardinalityBudgetCommand) {
    if (
      command.softLimit != null &&
      command.hardLimit != null &&
      command.hardLimit < command.softLimit
    ) {
      throw new BadRequestException(
        "hardLimit must be greater than or equal to softLimit",
      );
    }
    return this.repo.upsert({
      organizationId: command.organizationId,
      signalType: command.signalType,
      softLimit: command.softLimit,
      hardLimit: command.hardLimit,
      notifyThresholdPct: command.notifyThresholdPct,
    });
  }
}

@CommandHandler(DeleteCardinalityBudgetCommand)
export class DeleteCardinalityBudgetHandler
  implements ICommandHandler<DeleteCardinalityBudgetCommand>
{
  constructor(
    @Inject(CARDINALITY_BUDGET_REPOSITORY)
    private readonly repo: ICardinalityBudgetRepository,
  ) {}

  async execute(command: DeleteCardinalityBudgetCommand) {
    const ok = await this.repo.deactivate(
      command.organizationId,
      command.budgetId,
    );
    if (!ok) {
      throw new NotFoundException(`Budget ${command.budgetId} not found`);
    }
    return { id: command.budgetId, deleted: true };
  }
}

// ─── Queries ─────────────────────────────────────────────────────────────────

@QueryHandler(ListAgentDimensionPoliciesQuery)
export class ListAgentDimensionPoliciesHandler
  implements IQueryHandler<ListAgentDimensionPoliciesQuery>
{
  constructor(
    @Inject(AGENT_DIMENSION_POLICY_REPOSITORY)
    private readonly repo: IAgentDimensionPolicyRepository,
  ) {}

  async execute(query: ListAgentDimensionPoliciesQuery) {
    return this.repo.list(
      query.organizationId,
      query.capability,
      query.limit,
      query.offset,
    );
  }
}

@QueryHandler(GetAgentDimensionPolicyQuery)
export class GetAgentDimensionPolicyHandler
  implements IQueryHandler<GetAgentDimensionPolicyQuery>
{
  constructor(
    @Inject(AGENT_DIMENSION_POLICY_REPOSITORY)
    private readonly repo: IAgentDimensionPolicyRepository,
  ) {}

  async execute(query: GetAgentDimensionPolicyQuery) {
    const policy = await this.repo.getById(
      query.organizationId,
      query.policyId,
    );
    if (!policy) {
      throw new NotFoundException(`Policy ${query.policyId} not found`);
    }
    return policy;
  }
}

@QueryHandler(GetDistributedPoliciesQuery)
export class GetDistributedPoliciesHandler
  implements IQueryHandler<GetDistributedPoliciesQuery>
{
  constructor(
    @Inject(AGENT_DIMENSION_POLICY_REPOSITORY)
    private readonly repo: IAgentDimensionPolicyRepository,
  ) {}

  async execute(query: GetDistributedPoliciesQuery) {
    return this.repo.getActivePoliciesForDistribution(
      query.organizationId,
      query.capability,
    );
  }
}

@QueryHandler(ListCardinalityBudgetsQuery)
export class ListCardinalityBudgetsHandler
  implements IQueryHandler<ListCardinalityBudgetsQuery>
{
  constructor(
    @Inject(CARDINALITY_BUDGET_REPOSITORY)
    private readonly repo: ICardinalityBudgetRepository,
  ) {}

  async execute(query: ListCardinalityBudgetsQuery) {
    return this.repo.list(query.organizationId);
  }
}

export const CardinalityGovernanceCommandHandlers = [
  CreateAgentDimensionPolicyHandler,
  SetPolicyRolloutStatusHandler,
  DeactivateAgentDimensionPolicyHandler,
  UpsertCardinalityBudgetHandler,
  DeleteCardinalityBudgetHandler,
];

export const CardinalityGovernanceQueryHandlers = [
  ListAgentDimensionPoliciesHandler,
  GetAgentDimensionPolicyHandler,
  GetDistributedPoliciesHandler,
  ListCardinalityBudgetsHandler,
];
