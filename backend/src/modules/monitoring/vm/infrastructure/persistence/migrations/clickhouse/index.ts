import { CreateVMMetricsTable1711000000034 } from "./1711000000034-CreateVMMetricsTable";
import { CreateVMMetricsViews1711000000035 } from "./1711000000035-CreateVMMetricsViews";
import { AddVMMetricsIntervalViews1711000000036 } from "./1711000000036-AddVMMetricsIntervalViews";

export const VMClickHouseMigrations = [
  CreateVMMetricsTable1711000000034,
  CreateVMMetricsViews1711000000035,
  AddVMMetricsIntervalViews1711000000036,
];

export const VMClickHouseMigrationConfig = {
  moduleName: "monitoring-vm",
  database: "clickhouse" as const,
  migrations: VMClickHouseMigrations,
};

export { CreateVMMetricsTable1711000000034 };
export { CreateVMMetricsViews1711000000035 };
export { AddVMMetricsIntervalViews1711000000036 };
