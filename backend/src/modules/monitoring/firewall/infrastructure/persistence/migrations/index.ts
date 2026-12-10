import { MigrationInterface } from 'typeorm';
import { CreateFirewallDevicesTable1727000000010 } from './postgres/1727000000010-CreateFirewallDevicesTable';
import { CreateFirewallCredentialsTable1727000000020 } from './postgres/1727000000020-CreateFirewallCredentialsTable';
import { CreateFirewallRulesTable1727000000030 } from './postgres/1727000000030-CreateFirewallRulesTable';

export const FirewallMigrations: (new () => MigrationInterface)[] = [
  CreateFirewallDevicesTable1727000000010,
  CreateFirewallCredentialsTable1727000000020,
  CreateFirewallRulesTable1727000000030,
];

export {
  CreateFirewallDevicesTable1727000000010,
  CreateFirewallCredentialsTable1727000000020,
  CreateFirewallRulesTable1727000000030,
};
