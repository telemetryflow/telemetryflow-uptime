export * from "./RegisterInstance.handler";
export * from "./UpdateInstance.handler";
export * from "./DeregisterInstance.handler";
export * from "./TestConnection.handler";
export * from "./AgentRegisterInstance.handler";
export * from "./AgentSyncInstance.handler";
export * from "./UpdateInstanceStatus.handler";
export * from "./BulkOperateInstances.handler";
export * from "./ManageTags.handler";
export * from "./MonitoringRule.handler";
export * from "./GetInstance.handler";
export * from "./ListInstances.handler";
export * from "./GetFleetStats.handler";
export * from "./GetSupportedTypes.handler";
export * from "./ListMonitoringRules.handler";

import { RegisterInstanceHandler } from "./RegisterInstance.handler";
import { UpdateInstanceHandler } from "./UpdateInstance.handler";
import { DeregisterInstanceHandler } from "./DeregisterInstance.handler";
import {
  TestConnectionHandler,
  TestConnectionAdHocHandler,
} from "./TestConnection.handler";
import { AgentRegisterInstanceHandler } from "./AgentRegisterInstance.handler";
import { AgentSyncInstanceHandler } from "./AgentSyncInstance.handler";
import { UpdateInstanceStatusHandler } from "./UpdateInstanceStatus.handler";
import { BulkOperateInstancesHandler } from "./BulkOperateInstances.handler";
import { ManageTagsHandler } from "./ManageTags.handler";
import {
  CreateMonitoringRuleHandler,
  UpdateMonitoringRuleHandler,
  DeleteMonitoringRuleHandler,
} from "./MonitoringRule.handler";
import { GetInstanceHandler } from "./GetInstance.handler";
import { ListInstancesHandler } from "./ListInstances.handler";
import {
  GetFleetStatsHandler,
  GetFleetStatsByTypeHandler,
  GetFleetStatsByProviderHandler,
  GetFleetStatsByStatusHandler,
} from "./GetFleetStats.handler";
import {
  GetSupportedTypesHandler,
  GetSupportedProvidersHandler,
} from "./GetSupportedTypes.handler";
import {
  ListMonitoringRulesHandler,
  GetMonitoringRuleHandler,
  GetInstanceTagsHandler,
  GetInstanceRulesHandler,
} from "./ListMonitoringRules.handler";

export const CommandHandlers = [
  RegisterInstanceHandler,
  UpdateInstanceHandler,
  DeregisterInstanceHandler,
  TestConnectionHandler,
  TestConnectionAdHocHandler,
  AgentRegisterInstanceHandler,
  AgentSyncInstanceHandler,
  UpdateInstanceStatusHandler,
  BulkOperateInstancesHandler,
  ManageTagsHandler,
  CreateMonitoringRuleHandler,
  UpdateMonitoringRuleHandler,
  DeleteMonitoringRuleHandler,
];

export const QueryHandlers = [
  GetInstanceHandler,
  ListInstancesHandler,
  GetFleetStatsHandler,
  GetFleetStatsByTypeHandler,
  GetFleetStatsByProviderHandler,
  GetFleetStatsByStatusHandler,
  GetSupportedTypesHandler,
  GetSupportedProvidersHandler,
  ListMonitoringRulesHandler,
  GetMonitoringRuleHandler,
  GetInstanceTagsHandler,
  GetInstanceRulesHandler,
];
