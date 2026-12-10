import { MigrationInterface } from "typeorm";
import { CreateIncidentsTable1716000000001 } from "./1716000000001-CreateIncidentsTable";
import { CreateItsmTables1716000000010 } from "./1716000000010-CreateItsmTables";
import { AddRcaFingerprint1716000000020 } from "./1716000000020-AddRcaFingerprint";
import { AddPostmortemFingerprint1716000000021 } from "./1716000000021-AddPostmortemFingerprint";

export const IrmMigrations: (new () => MigrationInterface)[] = [
  CreateIncidentsTable1716000000001,
  CreateItsmTables1716000000010,
  AddRcaFingerprint1716000000020,
  AddPostmortemFingerprint1716000000021,
];

export {
  CreateIncidentsTable1716000000001,
  CreateItsmTables1716000000010,
  AddRcaFingerprint1716000000020,
  AddPostmortemFingerprint1716000000021,
};
