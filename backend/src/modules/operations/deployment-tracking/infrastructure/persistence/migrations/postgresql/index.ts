/**
 * Deployment Tracking PostgreSQL Migrations Index
 *
 * Named-array export so the modular migration runner can discover these
 * (see backend/CLAUDE.md — migration index files MUST export named arrays).
 */
import { MigrationInterface } from "typeorm";
import { CreateDeploymentTrackingTables1731000000001 } from "./1731000000001-CreateDeploymentTrackingTables";

export const DeploymentTrackingMigrations: (new () => MigrationInterface)[] = [
  CreateDeploymentTrackingTables1731000000001,
];

export { CreateDeploymentTrackingTables1731000000001 };
