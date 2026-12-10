import { MigrationInterface } from "typeorm";
import { CreateAtlasConnections1724003000001 } from "./1724003000001-CreateAtlasConnections";
import { CreateAtlasClusters1724003000002 } from "./1724003000002-CreateAtlasClusters";
import { CreateAtlasCollectionSchedules1724003000003 } from "./1724003000003-CreateAtlasCollectionSchedules";

export const DbMongodbAtlasPostgresMigrations: (new () => MigrationInterface)[] = [
  CreateAtlasConnections1724003000001,
  CreateAtlasClusters1724003000002,
  CreateAtlasCollectionSchedules1724003000003,
];

export {
  CreateAtlasConnections1724003000001,
  CreateAtlasClusters1724003000002,
  CreateAtlasCollectionSchedules1724003000003,
};
