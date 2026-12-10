import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import {
  ListMonitoringRulesQuery,
  GetMonitoringRuleQuery,
  GetInstanceTagsQuery,
  GetInstanceRulesQuery,
} from "../queries/ListMonitoringRules.query";
import {
  IMonitoringRuleRepository,
  MONITORING_RULE_REPOSITORY,
} from "../../domain/repositories/IMonitoringRuleRepository";
import {
  IInstanceTagRepository,
  INSTANCE_TAG_REPOSITORY,
} from "../../domain/repositories/IInstanceTagRepository";
import {
  IDatabaseInstanceRepository,
  DATABASE_INSTANCE_REPOSITORY,
} from "../../domain/repositories/IDatabaseInstanceRepository";
import { DatabaseInstanceId } from "../../domain/value-objects/DatabaseInstanceId";

@QueryHandler(ListMonitoringRulesQuery)
export class ListMonitoringRulesHandler implements IQueryHandler<ListMonitoringRulesQuery> {
  constructor(
    @Inject(MONITORING_RULE_REPOSITORY)
    private readonly repo: IMonitoringRuleRepository,
  ) {}

  async execute(query: ListMonitoringRulesQuery) {
    return this.repo.findAll(
      query.orgId,
      { page: query.page, limit: query.pageSize },
      query.instanceId,
    );
  }
}

@QueryHandler(GetMonitoringRuleQuery)
export class GetMonitoringRuleHandler implements IQueryHandler<GetMonitoringRuleQuery> {
  constructor(
    @Inject(MONITORING_RULE_REPOSITORY)
    private readonly repo: IMonitoringRuleRepository,
  ) {}

  async execute(query: GetMonitoringRuleQuery) {
    const rule = await this.repo.findById(query.ruleId);
    if (!rule || rule.organizationId !== query.orgId) {
      throw new NotFoundException("Rule not found");
    }
    return rule.getProps();
  }
}

@QueryHandler(GetInstanceTagsQuery)
export class GetInstanceTagsHandler implements IQueryHandler<GetInstanceTagsQuery> {
  constructor(
    @Inject(INSTANCE_TAG_REPOSITORY)
    private readonly tagRepo: IInstanceTagRepository,
    @Inject(DATABASE_INSTANCE_REPOSITORY)
    private readonly instanceRepo: IDatabaseInstanceRepository,
  ) {}

  async execute(query: GetInstanceTagsQuery) {
    const instance = await this.instanceRepo.findById(
      DatabaseInstanceId.create(query.instanceId),
    );
    if (!instance || instance.organizationId !== query.orgId) {
      throw new NotFoundException("Instance not found");
    }
    return this.tagRepo.findByInstance(query.instanceId);
  }
}

@QueryHandler(GetInstanceRulesQuery)
export class GetInstanceRulesHandler implements IQueryHandler<GetInstanceRulesQuery> {
  constructor(
    @Inject(MONITORING_RULE_REPOSITORY)
    private readonly ruleRepo: IMonitoringRuleRepository,
    @Inject(DATABASE_INSTANCE_REPOSITORY)
    private readonly instanceRepo: IDatabaseInstanceRepository,
  ) {}

  async execute(query: GetInstanceRulesQuery) {
    const instance = await this.instanceRepo.findById(
      DatabaseInstanceId.create(query.instanceId),
    );
    if (!instance || instance.organizationId !== query.orgId) {
      throw new NotFoundException("Instance not found");
    }
    return (await this.ruleRepo.findByInstance(query.instanceId)).map((r) =>
      r.getProps(),
    );
  }
}
