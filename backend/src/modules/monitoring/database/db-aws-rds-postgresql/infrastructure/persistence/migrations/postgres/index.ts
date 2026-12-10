import { MigrationInterface } from "typeorm";
import { CreateAwsCredentials1724012000001 } from "./1724012000001-create-aws-credentials";
import { CreateRdsPostgresInstances1724012000002 } from "./1724012000002-create-rds-postgres-instances";

export const DbAwsRdsPostgresqlPostgresMigrations: (new () => MigrationInterface)[] = [
  CreateAwsCredentials1724012000001,
  CreateRdsPostgresInstances1724012000002,
];

export {
  CreateAwsCredentials1724012000001,
  CreateRdsPostgresInstances1724012000002,
};
