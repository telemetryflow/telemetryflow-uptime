import { MigrationInterface } from "typeorm";
import { CreateIrmFlaresTable1716000000030 } from "./1716000000030-CreateIrmFlaresTable";
import { AddFlareMaintenanceIndexes1716000000031 } from "./1716000000031-AddFlareMaintenanceIndexes";

/**
 * Flare module migrations. The table is `irm_flares` and the migration ids keep
 * the IRM `1716*` range because flares are an IRM-domain artifact; the code,
 * however, lives in this standalone module. Discovered by the migration-runner
 * via this named-array export.
 */
export const FlareMigrations: (new () => MigrationInterface)[] = [
  CreateIrmFlaresTable1716000000030,
  AddFlareMaintenanceIndexes1716000000031,
];

export {
  CreateIrmFlaresTable1716000000030,
  AddFlareMaintenanceIndexes1716000000031,
};
