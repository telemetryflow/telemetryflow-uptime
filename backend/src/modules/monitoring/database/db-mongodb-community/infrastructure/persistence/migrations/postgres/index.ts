import { MigrationInterface } from "typeorm";
import { CreateMongoInstances1724002000001 } from "./1724002000001-CreateMongoInstances";
import { CreateMongoReplicaSets1724002000002 } from "./1724002000002-CreateMongoReplicaSets";

export const DbMongodbCommunityPostgresMigrations: (new () => MigrationInterface)[] = [
  CreateMongoInstances1724002000001,
  CreateMongoReplicaSets1724002000002,
];

export {
  CreateMongoInstances1724002000001,
  CreateMongoReplicaSets1724002000002,
};
