import { CreateVMsTable1711000000031 } from "./1711000000031-CreateVMsTable";
import { AddHostIdToVMs1711000000032 } from "./1711000000032-AddHostIdToVMs";

export const VMPostgresMigrations = [
  CreateVMsTable1711000000031,
  AddHostIdToVMs1711000000032,
];

export const VMPostgresMigrationConfig = {
  moduleName: "monitoring-vm",
  database: "postgres" as const,
  migrations: VMPostgresMigrations,
};

export { CreateVMsTable1711000000031, AddHostIdToVMs1711000000032 };
