import { GetFirewallOverviewHandler } from './GetFirewallOverview.handler';
import { ListFirewallDevicesHandler } from './ListFirewallDevices.handler';
import { ListFirewallThreatsHandler } from './ListFirewallThreats.handler';
import { ListDeviceRulesHandler } from './ListDeviceRules.handler';

export const FirewallQueryHandlers = [
  GetFirewallOverviewHandler,
  ListFirewallDevicesHandler,
  ListFirewallThreatsHandler,
  ListDeviceRulesHandler,
];

export {
  GetFirewallOverviewHandler,
  ListFirewallDevicesHandler,
  ListFirewallThreatsHandler,
  ListDeviceRulesHandler,
};
