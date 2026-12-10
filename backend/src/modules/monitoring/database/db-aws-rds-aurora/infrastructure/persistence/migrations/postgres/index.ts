import { MigrationInterface } from "typeorm";
import { CreateAuroraClusterTopology1724005000001 } from "./1724005000001-CreateAuroraClusterTopology";
import { CreateAuroraInstanceStatus1724005000002 } from "./1724005000002-CreateAuroraInstanceStatus";
import { CreateGlobalDatabaseStatus1724005000003 } from "./1724005000003-CreateGlobalDatabaseStatus";

export const DbAwsRdsAuroraPostgresMigrations: (new () => MigrationInterface)[] = [
  CreateAuroraClusterTopology1724005000001,
  CreateAuroraInstanceStatus1724005000002,
  CreateGlobalDatabaseStatus1724005000003,
];

export {
  CreateAuroraClusterTopology1724005000001,
  CreateAuroraInstanceStatus1724005000002,
  CreateGlobalDatabaseStatus1724005000003,
};
