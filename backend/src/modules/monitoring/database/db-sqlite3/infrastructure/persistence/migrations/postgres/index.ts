import { MigrationInterface } from "typeorm";
import { CreateSqlite3Databases1724010000001 } from "./1724010000001-CreateSqlite3Databases";
import { CreateSqlite3TablesCatalog1724010000002 } from "./1724010000002-CreateSqlite3TablesCatalog";
import { CreateSqlite3IndexesCatalog1724010000003 } from "./1724010000003-CreateSqlite3IndexesCatalog";

export const DbSqlite3PostgresMigrations: (new () => MigrationInterface)[] = [
  CreateSqlite3Databases1724010000001,
  CreateSqlite3TablesCatalog1724010000002,
  CreateSqlite3IndexesCatalog1724010000003,
];

export {
  CreateSqlite3Databases1724010000001,
  CreateSqlite3TablesCatalog1724010000002,
  CreateSqlite3IndexesCatalog1724010000003,
};
