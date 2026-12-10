import { MigrationInterface } from "typeorm";
import { CreateAwsCredentials1724004000001 } from "./1724004000001-CreateAwsCredentials";
import { CreateRdsMysqlInstances1724004000002 } from "./1724004000002-CreateRdsMysqlInstances";

export const DbAwsRdsMysqlPostgresMigrations: (new () => MigrationInterface)[] = [
  CreateAwsCredentials1724004000001,
  CreateRdsMysqlInstances1724004000002,
];

export {
  CreateAwsCredentials1724004000001,
  CreateRdsMysqlInstances1724004000002,
};
