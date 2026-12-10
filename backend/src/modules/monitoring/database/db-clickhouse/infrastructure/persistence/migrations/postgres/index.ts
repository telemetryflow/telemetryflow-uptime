import { MigrationInterface } from "typeorm";
import { CreateDbClickhouseInstanceMetadata1724007000001 } from "./1724007000001-CreateDbClickhouseInstances";

export const DbMonitoringClickHousePostgresMigrations: (new () => MigrationInterface)[] = [
  CreateDbClickhouseInstanceMetadata1724007000001,
];

export { CreateDbClickhouseInstanceMetadata1724007000001 };
