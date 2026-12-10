import { RegisterDeviceHandler } from './RegisterDevice.handler';
import { UpdateDeviceHandler } from './UpdateDevice.handler';
import { DeregisterDeviceHandler } from './DeregisterDevice.handler';
import { UpdateDeviceStatusHandler } from './UpdateDeviceStatus.handler';
import { ManageTagsHandler } from './ManageTags.handler';
import { BulkOperateDevicesHandler } from './BulkOperateDevices.handler';
import { TestReachabilityHandler, TestReachabilityAdHocHandler } from './TestReachability.handler';
import { CreateMonitoringRuleHandler } from './CreateMonitoringRule.handler';
import { UpdateMonitoringRuleHandler } from './UpdateMonitoringRule.handler';
import { DeleteMonitoringRuleHandler } from './DeleteMonitoringRule.handler';
import { GetDeviceHandler } from './GetDevice.handler';
import { ListDevicesHandler } from './ListDevices.handler';
import { GetFleetStatsHandler, GetFleetStatsByTypeHandler, GetFleetStatsBySiteHandler } from './GetFleetStats.handler';
import { GetSupportedTypesHandler, GetSupportedVendorsHandler } from './GetSupportedTypes.handler';

export const NetInventoryCommandHandlers = [
  RegisterDeviceHandler,
  UpdateDeviceHandler,
  DeregisterDeviceHandler,
  UpdateDeviceStatusHandler,
  ManageTagsHandler,
  BulkOperateDevicesHandler,
  TestReachabilityHandler,
  TestReachabilityAdHocHandler,
  CreateMonitoringRuleHandler,
  UpdateMonitoringRuleHandler,
  DeleteMonitoringRuleHandler,
];

export const NetInventoryQueryHandlers = [
  GetDeviceHandler,
  ListDevicesHandler,
  GetFleetStatsHandler,
  GetFleetStatsByTypeHandler,
  GetFleetStatsBySiteHandler,
  GetSupportedTypesHandler,
  GetSupportedVendorsHandler,
];

export const NetInventoryHandlers = [
  ...NetInventoryCommandHandlers,
  ...NetInventoryQueryHandlers,
];
