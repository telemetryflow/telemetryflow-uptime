import { MigrationInterface } from "typeorm";
import { CreateTsdbInstances1724009000001 } from "./1724009000001-CreateTsdbInstancesTable";
import { CreateTsdbHypertableSnapshots1724009000002 } from "./1724009000002-CreateTsdbHypertableSnapshotsTable";
import { CreateTsdbJobSnapshots1724009000003 } from "./1724009000003-CreateTsdbJobSnapshotsTable";

export const DbTimescaledbPostgresMigrations: (new () => MigrationInterface)[] = [
  CreateTsdbInstances1724009000001,
  CreateTsdbHypertableSnapshots1724009000002,
  CreateTsdbJobSnapshots1724009000003,
];

export {
  CreateTsdbInstances1724009000001,
  CreateTsdbHypertableSnapshots1724009000002,
  CreateTsdbJobSnapshots1724009000003,
};
