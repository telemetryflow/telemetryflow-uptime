import { CreateExemplarsTable1708000000010 } from "./1708000000010-CreateExemplarsTable";
import { AddExemplarsIntervalViews1708000000011 } from "./1708000000011-AddExemplarsIntervalViews";

export const ExemplarsClickHouseMigrations = [
  CreateExemplarsTable1708000000010,
  AddExemplarsIntervalViews1708000000011,
];

export const ExemplarsClickHouseMigrationConfig = {
  moduleName: "telemetry-exemplars",
  database: "clickhouse" as const,
  migrations: ExemplarsClickHouseMigrations,
};

export { CreateExemplarsTable1708000000010 };
export { AddExemplarsIntervalViews1708000000011 };
