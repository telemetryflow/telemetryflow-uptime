import { MigrationInterface } from "typeorm";
import { CreateMssqlInstances1724011000001 } from "./1724011000001-CreateMssqlInstancesTable";
import { CreateMssqlMonitoringRules1724011000002 } from "./1724011000002-CreateMssqlMonitoringRulesTable";

export const DbMssqlPostgresMigrations: (new () => MigrationInterface)[] = [
  CreateMssqlInstances1724011000001,
  CreateMssqlMonitoringRules1724011000002,
];

export {
  CreateMssqlInstances1724011000001,
  CreateMssqlMonitoringRules1724011000002,
};
