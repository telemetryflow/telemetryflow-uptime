import { MigrationInterface } from "typeorm";
import { CreateServiceMapTables1720000000001 } from "./1720000000001-CreateServiceMapTables";
import { CreateServiceMapMetricsTable1720000000002 } from "./1720000000002-CreateServiceMapMetricsTable";
import { CreateInfraHealthTable1720000000003 } from "./1720000000003-CreateInfraHealthTable";
import { DedupeAndConstrainServiceMapServices1720000000004 } from "./1720000000004-DedupeAndConstrainServiceMapServices";

export const ServiceMapMigrations: (new () => MigrationInterface)[] = [
  CreateServiceMapTables1720000000001,
  CreateServiceMapMetricsTable1720000000002,
  CreateInfraHealthTable1720000000003,
  DedupeAndConstrainServiceMapServices1720000000004,
];

export {
  CreateServiceMapTables1720000000001,
  CreateServiceMapMetricsTable1720000000002,
  CreateInfraHealthTable1720000000003,
  DedupeAndConstrainServiceMapServices1720000000004,
};
