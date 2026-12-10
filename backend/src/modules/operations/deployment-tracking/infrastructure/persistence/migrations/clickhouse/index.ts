/**
 * Deployment Tracking ClickHouse Migrations Index
 *
 * Named-array export so the modular migration runner can discover these
 * (see backend/CLAUDE.md — migration index files MUST export named arrays).
 */
import { CreateDeploymentEventsTable1731000000101 } from "./1731000000101-CreateDeploymentEventsTable";

export { CreateDeploymentEventsTable1731000000101 };

export const DeploymentTrackingClickHouseMigrations = [
  CreateDeploymentEventsTable1731000000101,
];
