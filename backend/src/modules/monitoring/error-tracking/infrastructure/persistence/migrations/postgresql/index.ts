/**
 * Error Tracking PostgreSQL Migrations Index
 *
 * Named-array export so the modular migration runner can discover these
 * (see backend/CLAUDE.md — migration index files MUST export named arrays).
 */
import { MigrationInterface } from "typeorm";
import { CreateErrorTrackingTables1711900000001 } from "./1711900000001-CreateErrorTrackingTables";
import { CreateErrorSentryIntegrations1711900000002 } from "./1711900000002-CreateErrorSentryIntegrations";
import { AddErrorArtifactBlobs1711900000003 } from "./1711900000003-AddErrorArtifactBlobs";

export const ErrorTrackingMigrations: (new () => MigrationInterface)[] = [
  CreateErrorTrackingTables1711900000001,
  CreateErrorSentryIntegrations1711900000002,
  AddErrorArtifactBlobs1711900000003,
];

export {
  CreateErrorTrackingTables1711900000001,
  CreateErrorSentryIntegrations1711900000002,
  AddErrorArtifactBlobs1711900000003,
};
