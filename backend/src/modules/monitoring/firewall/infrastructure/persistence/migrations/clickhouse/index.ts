import { CreateFirewallThreatEventsTable1727000000040 } from './1727000000040-CreateFirewallThreatEventsTable';
import { CreateFirewallRuleHitsTable1727000000050 } from './1727000000050-CreateFirewallRuleHitsTable';
import { CreateFirewallSessionsTable1727000000060 } from './1727000000060-CreateFirewallSessionsTable';

export const FirewallClickHouseMigrations = [
  CreateFirewallThreatEventsTable1727000000040,
  CreateFirewallRuleHitsTable1727000000050,
  CreateFirewallSessionsTable1727000000060,
];

export const FirewallClickHouseMigrationConfig = {
  moduleName: 'monitoring-firewall',
  database: 'clickhouse' as const,
  migrations: FirewallClickHouseMigrations,
};

export {
  CreateFirewallThreatEventsTable1727000000040,
  CreateFirewallRuleHitsTable1727000000050,
  CreateFirewallSessionsTable1727000000060,
};
